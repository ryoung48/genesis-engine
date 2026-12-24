import { describe, expect, it } from "vitest"
import { MESH } from "@/model/mesh"
import { RNG } from "@/model/shared/random/rng"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import {
	computeLakeSeasonOverlay,
	computeLakeSeasonShores,
	LAKE_SHORE_MASK,
} from "@/ui/genesis/shared/lake-season-overlay"

const mesh = MESH.buildSphereMesh({
	n: 2000,
	jitter: 0.5,
	rng: RNG.createRng({ seed: 7 }),
})
const PERMANENT = 1
const SEASONAL = 2
const DRYING = 3

function lakeWorld({ season, steps }: { season: number; steps: number }) {
	const lakeSeason = new Uint8Array(mesh.numRegions)
	let edge = [1000]
	lakeSeason[1000] = season
	for (let step = 0; step < steps; step++) {
		const next: number[] = []
		for (const r of edge)
			for (let j = mesh.adjOffset[r]; j < mesh.adjOffset[r + 1]; j++) {
				const nb = mesh.adjList[j]
				if (lakeSeason[nb]) continue
				lakeSeason[nb] = season
				next.push(nb)
			}
		edge = next
	}
	const world = { mesh, rivers: { lakeSeason } }
	return {
		world: world as unknown as SerializedGenesisWorld,
		size: lakeSeason.filter(Boolean).length,
	}
}

const sum = (values: Uint8Array) => values.reduce((a, b) => a + b, 0)

describe("lake season shores", () => {
	it("leaves permanent lakes without a ring", () => {
		const { world } = lakeWorld({ season: PERMANENT, steps: 2 })
		expect(computeLakeSeasonOverlay(world)).toBeNull()
		expect(sum(computeLakeSeasonShores(world).isBed)).toBe(0)
	})

	it("rings a seasonal lake and keeps all of it as water", () => {
		const { world, size } = lakeWorld({ season: SEASONAL, steps: 2 })
		const { isBed, normals, ringWidth } = computeLakeSeasonShores(world)
		expect(sum(isBed)).toBe(0)
		expect(ringWidth.filter((width) => width > 0).length).toBe(size)
		expect(normals.has(1000)).toBe(false)
		const overlay = computeLakeSeasonOverlay(world)
		for (const r of normals.keys())
			expect(overlay?.[r * 4 + 3]).toBe(LAKE_SHORE_MASK)
	})

	it("shrinks a drying lake to a pool in the middle", () => {
		const { world, size } = lakeWorld({ season: DRYING, steps: 3 })
		const { isBed, ringWidth } = computeLakeSeasonShores(world)
		expect(isBed[1000]).toBe(0)
		expect(ringWidth[1000]).toBeGreaterThan(0)
		expect(sum(isBed)).toBeGreaterThan(size / 2)
	})

	it("keeps water inside the ring of a one-region lake", () => {
		for (const season of [SEASONAL, DRYING]) {
			const { world } = lakeWorld({ season, steps: 0 })
			const { isBed, normals, ringWidth } = computeLakeSeasonShores(world)
			expect(isBed[1000]).toBe(0)
			const list = normals.get(1000) ?? []
			for (let i = 0; i < list.length; i += 3) {
				const distance =
					list[i] * mesh.r_xyz[3000] +
					list[i + 1] * mesh.r_xyz[3001] +
					list[i + 2] * mesh.r_xyz[3002]
				expect(distance).toBeGreaterThan(ringWidth[1000])
			}
		}
	})
})
