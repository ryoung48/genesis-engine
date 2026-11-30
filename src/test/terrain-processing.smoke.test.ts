import { afterEach, describe, expect, it, vi } from "vitest"
import { MESH } from "@/model/mesh"
import { TERRAIN_PROCESSING } from "@/model/pipelines/terrain-processing"
import { TERRAIN_PROCESSING_WORKER } from "@/model/pipelines/terrain-processing/worker"
import { RNG } from "@/model/shared/random/rng"

const mesh = MESH.buildSphereMesh({
	n: 100,
	jitter: 0.5,
	rng: RNG.createRng({ seed: 7 }),
})
const elevation = new Float32Array(mesh.numRegions)
for (let r = 0; r < elevation.length; r++) elevation[r] = r % 3 ? 0.1 : -0.1
const input = {
	mesh,
	elevation,
	params: {
		seed: 7,
		terrainWarp: 0,
		smoothing: 0,
		hydraulicErosion: 0,
		thermalErosion: 0,
		glacialErosion: 0,
		ridgeSharpening: 0,
	},
}

afterEach(() => vi.unstubAllGlobals())

function stubWorker(): Worker {
	const worker = {
		postMessage: vi.fn(),
		terminate: vi.fn(),
		onmessage: null,
		onerror: null,
		onmessageerror: null,
	} as unknown as Worker
	vi.stubGlobal(
		"Worker",
		vi.fn(function () {
			return worker
		}),
	)
	return worker
}

describe("terrain processing worker", () => {
	it("warms once, preserves input ownership, and settles a result once", async () => {
		const worker = stubWorker()
		const preparation = TERRAIN_PROCESSING_WORKER.create()
		expect(worker.postMessage).not.toHaveBeenCalled()
		preparation.start(input)
		preparation.start(input)
		expect(worker.postMessage).toHaveBeenCalledTimes(1)
		const call = vi.mocked(worker.postMessage).mock.calls[0]
		expect(call).toHaveLength(1)
		expect(call[0].mesh).not.toHaveProperty("triangles")
		expect(call[0].mesh.r_xyz).toBe(input.mesh.r_xyz)
		expect(call[0].elevation).toBe(input.elevation)
		worker.onmessage!.call(worker, {
			data: { type: "started" },
		} as MessageEvent)
		await preparation.started
		expect(worker.terminate).not.toHaveBeenCalled()
		const result = TERRAIN_PROCESSING.compute(structuredClone(input))
		worker.onmessage!.call(worker, {
			data: { type: "ready", result },
		} as MessageEvent)
		expect(await preparation.result).toEqual({ type: "ready", result })
		preparation.cancel()
		await preparation.started
		expect(worker.terminate).toHaveBeenCalledTimes(1)
		expect(result.timing.children.map((entry) => entry.Stage)).toEqual([
			"Soil creep (3 iters)",
		])
	})

	it("cancels a warmed worker before dispatch and ignores late replies", async () => {
		const worker = stubWorker()
		const preparation = TERRAIN_PROCESSING_WORKER.create()
		preparation.cancel()
		await preparation.started
		preparation.start(input)
		worker.onmessage!.call(worker, {
			data: { type: "error", message: "late" },
		} as MessageEvent)
		expect(await preparation.result).toEqual({
			type: "error",
			message: "Terrain processing cancelled",
		})
		expect(worker.postMessage).not.toHaveBeenCalled()
		expect(worker.terminate).toHaveBeenCalledTimes(1)
	})

	it("settles computation, loading, decoding, and dispatch failures", async () => {
		for (const failure of ["compute", "load", "decode", "dispatch"]) {
			const worker = stubWorker()
			const preparation = TERRAIN_PROCESSING_WORKER.create()
			if (failure === "compute")
				worker.onmessage!.call(worker, {
					data: { type: "error", message: "failed" },
				} as MessageEvent)
			if (failure === "load")
				worker.onerror!.call(worker, { message: "failed" } as ErrorEvent)
			if (failure === "decode")
				worker.onmessageerror!.call(worker, {} as MessageEvent)
			if (failure === "dispatch") {
				vi.mocked(worker.postMessage).mockImplementation(() => {
					throw new Error("failed")
				})
				preparation.start(input)
			}
			expect((await preparation.result).type).toBe("error")
			await preparation.started
			expect(worker.terminate).toHaveBeenCalledTimes(1)
		}
	})
})
