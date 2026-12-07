import { mkdirSync, writeFileSync } from "node:fs"
import { beforeAll, describe, expect, it } from "vitest"
import { EARTHQUAKES } from "@/model/geography/terrain/earthquakes"
import { HAZARDS } from "@/model/geography/terrain/hazards"
import { LANDMARKS } from "@/model/geography/terrain/landmarks"
import { TSUNAMI_CONFIG } from "@/model/geography/terrain/tsunami-config"
import { TSUNAMIS } from "@/model/geography/terrain/tsunamis"
import { TSUNAMI_COAST } from "@/model/geography/terrain/tsunamis/coast"
import { TSUNAMI_WAVE } from "@/model/geography/terrain/tsunamis/propagation"
import { TSUNAMI_SOURCE } from "@/model/geography/terrain/tsunamis/source"
import type { GenesisWorld } from "@/model/pipelines/types"
import { SEED_LABEL } from "@/model/shared/random/seed-label"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { buildHoverTsunami } from "@/ui/genesis/hover/info-panel-model"
import { generateWorld } from "./world-cache"

const SEED = SEED_LABEL.resolveSeedLabel("0uhxys") as number
const NUM_POINTS = 204_000
const DEEP_M = 4000

let world: GenesisWorld
let openWater: Uint8Array
let generationMs = 0

beforeAll(() => {
	const started = performance.now()
	world = generateWorld({ seed: SEED, numPoints: NUM_POINTS })
	generationMs = performance.now() - started
	openWater = LANDMARKS.openWaterMask({
		isLand: world.isLand,
		landmarks: world.landmarks!,
	})
}, 900_000)

function greatCircleKm(a: number, b: number): number {
	const { r_xyz } = world.mesh
	const dot =
		r_xyz[3 * a] * r_xyz[3 * b] +
		r_xyz[3 * a + 1] * r_xyz[3 * b + 1] +
		r_xyz[3 * a + 2] * r_xyz[3 * b + 2]
	return Math.acos(Math.min(1, Math.max(-1, dot))) * world.params.planetRadiusKm
}

describe("tsunami sources", () => {
	it("sizes quake and eruption waves", () => {
		const m9 = TSUNAMI_SOURCE.fromQuake({ magnitude: 9, edgeKm: 50 })
		expect(m9.amplitudeM).toBeGreaterThan(2.6)
		expect(m9.amplitudeM).toBeLessThan(2.8)
		expect(m9.radiusKm).toBeGreaterThan(195)
		expect(m9.radiusKm).toBeLessThan(205)
		const m75 = TSUNAMI_SOURCE.fromQuake({ magnitude: 7.5, edgeKm: 50 })
		expect(m75.amplitudeM).toBeGreaterThan(0.37)
		expect(m75.amplitudeM).toBeLessThan(0.43)
		expect(
			[6, 7, 8].map(
				(vei) => TSUNAMI_SOURCE.fromEruption({ vei, edgeKm: 50 }).amplitudeM,
			),
		).toEqual([10, 20, 40])
		expect(TSUNAMI_SOURCE.fromEruption({ vei: 6, edgeKm: 50 }).radiusKm).toBe(
			25,
		)
	})
})

describe("tsunami severity", () => {
	it("bins heights by log2", () => {
		const classes = [0.4, 0.5, 1, 2, 8, 31, 32, 100].map(TSUNAMIS.severity)
		expect(classes).toEqual([-1, 0, 1, 2, 4, 5, 6, 6])
		expect(TSUNAMIS.label(0)).toBe("Minor")
		expect(TSUNAMIS.label(6)).toBe("Catastrophic")
	})
})

describe("wave propagation", () => {
	it("follows long-wave speed and spreading over uniform deep water", () => {
		const { mesh, params } = world
		const everywhere = new Uint8Array(mesh.numRegions).fill(1)
		const depthM = new Float32Array(mesh.numRegions).fill(DEEP_M)
		const source = { amplitudeM: 2, radiusKm: 50 }
		const start = 1234
		const field = TSUNAMI_WAVE.sweep({
			mesh,
			depthM,
			speedMs: TSUNAMI_WAVE.speeds({ depthM }),
			openWater: everywhere,
			sources: [start],
			source,
			sourceDepthM: DEEP_M,
			planetRadiusKm: params.planetRadiusKm,
			workspace: TSUNAMI_WAVE.workspace({ numRegions: mesh.numRegions }),
		})
		const speed = Math.sqrt(TSUNAMI_CONFIG.gravity * DEEP_M)
		let checked = 0
		field.regions.forEach((r, i) => {
			const km = greatCircleKm(start, r)
			if (km < 1000) return
			checked++
			const seconds = (km * 1000) / speed
			expect(field.arrivalS[i]).toBeGreaterThanOrEqual(seconds * 0.99)
			expect(field.arrivalS[i]).toBeLessThanOrEqual(seconds * 1.35)
			const best =
				source.amplitudeM *
				Math.sqrt(
					source.radiusKm /
						(params.planetRadiusKm *
							Math.sin(Math.min(km / params.planetRadiusKm, Math.PI / 2))),
				) *
				Math.exp(-km / TSUNAMI_CONFIG.dissipationKm)
			expect(field.amplitudeM[i]).toBeLessThanOrEqual(best * 1.001)
			expect(field.amplitudeM[i]).toBeGreaterThan(best * 0.6)
		})
		expect(checked).toBeGreaterThan(100)
		const again = TSUNAMI_WAVE.sweep({
			mesh,
			depthM,
			speedMs: TSUNAMI_WAVE.speeds({ depthM }),
			openWater: everywhere,
			sources: [start],
			source,
			sourceDepthM: DEEP_M,
			planetRadiusKm: params.planetRadiusKm,
			workspace: TSUNAMI_WAVE.workspace({ numRegions: mesh.numRegions }),
		})
		expect(again).toEqual(field)
	})

	it("stays in open water and drops waves below the cutoff", () => {
		const { mesh, params, elevation_km } = world
		const depthM = new Float32Array(mesh.numRegions)
		for (let r = 0; r < mesh.numRegions; r++)
			if (openWater[r]) depthM[r] = Math.max(0, -elevation_km[r]) * 1000
		const start = openWater.findIndex((w, r) => w === 1 && depthM[r] > 3000)
		const field = TSUNAMI_WAVE.sweep({
			mesh,
			depthM,
			speedMs: TSUNAMI_WAVE.speeds({ depthM }),
			openWater,
			sources: [start],
			source: TSUNAMI_SOURCE.fromQuake({ magnitude: 9, edgeKm: 50 }),
			sourceDepthM: depthM[start],
			planetRadiusKm: params.planetRadiusKm,
			workspace: TSUNAMI_WAVE.workspace({ numRegions: mesh.numRegions }),
		})
		expect(field.regions.length).toBeGreaterThan(1000)
		expect(field.regions.every((r) => openWater[r] === 1)).toBe(true)
		const small = TSUNAMI_WAVE.sweep({
			mesh,
			depthM,
			speedMs: TSUNAMI_WAVE.speeds({ depthM }),
			openWater,
			sources: [start],
			source: { amplitudeM: 0.04, radiusKm: 50 },
			sourceDepthM: depthM[start],
			planetRadiusKm: params.planetRadiusKm,
			workspace: TSUNAMI_WAVE.workspace({ numRegions: mesh.numRegions }),
		})
		expect(small.regions.length).toBe(0)
	})
})

describe("coast", () => {
	const coastal = () => {
		const { mesh, isLand } = world
		for (let r = 0; r < mesh.numRegions; r++) {
			if (!isLand[r]) continue
			const around = Array.from(
				mesh.adjList.subarray(mesh.adjOffset[r], mesh.adjOffset[r + 1]),
			)
			const sea = around.find((nb) => openWater[nb])
			if (sea !== undefined && around.some((nb) => isLand[nb]))
				return { land: r, sea }
		}
		throw new Error("no coast")
	}

	it("scales run-up by shore relief", () => {
		const { mesh, isLand } = world
		const { land, sea } = coastal()
		const wave = { regions: [sea], arrivalS: [600], amplitudeM: [4] }
		const heights = [0, 1, 2, 3].map((code) => {
			const relief = new Uint8Array(mesh.numRegions).fill(code)
			const hit = TSUNAMI_COAST.strike({ mesh, isLand, relief, wave })
			return hit.heightM[hit.regions.indexOf(land)]
		})
		expect(heights).toEqual([4, 4, 6, 10])
	})

	it("decays inland and stops at higher ground", () => {
		const { mesh, isLand, params } = world
		const { land } = coastal()
		const strike = { regions: [land], heightM: [400], arrivalS: [600] }
		const flat = new Float32Array(mesh.numRegions)
		const low = TSUNAMI_COAST.inundate({
			mesh,
			elevationKm: flat,
			isLand,
			planetRadiusKm: params.planetRadiusKm,
			strike,
		})
		expect(low.regions.length).toBeGreaterThan(1)
		low.regions.forEach((r, i) => {
			expect(low.depthM[i]).toBeCloseTo(low.heightM[i], 4)
			expect(low.heightM[i]).toBeLessThanOrEqual(400)
			expect(isLand[r]).toBe(1)
			if (r !== land) {
				const km = greatCircleKm(land, r)
				expect(low.heightM[i]).toBeGreaterThanOrEqual(
					400 - TSUNAMI_CONFIG.decayMPerKm * km * 1.6,
				)
			}
		})
		const hill = new Float32Array(mesh.numRegions).fill(0.5)
		const high = TSUNAMI_COAST.inundate({
			mesh,
			elevationKm: hill,
			isLand,
			planetRadiusKm: params.planetRadiusKm,
			strike,
		})
		expect(high.regions).toEqual([land])
		expect(high.depthM).toEqual([0])
		expect(high.heightM).toEqual([400])
	})
})

describe("quake lookback", () => {
	it("keeps the display history as a subset of a longer lookback", () => {
		const { mesh, boundary, params } = world
		const { seeds, base } = HAZARDS.quakeSeeds({ boundary, oceanic: "full" })
		const segments = EARTHQUAKES.segments({
			mesh,
			boundary,
			seeds,
			base,
			planetRadiusKm: params.planetRadiusKm,
		})
		const shared = {
			segments,
			planetRadiusKm: params.planetRadiusKm,
			seed: params.seed,
		}
		const display = EARTHQUAKES.history(shared)
		expect(display).toEqual(world.seismicity.quakes)
		const within = display.filter((q) => q.years <= 100)
		const long = EARTHQUAKES.lookback({
			...shared,
			windows: { 7: 100, 8: 100, 9: 100 },
		})
		const key = (q: (typeof display)[number]) =>
			`${q.segment}:${q.region}:${q.years}:${q.magnitude}`
		const longKeys = new Set(long.map(key))
		expect(within.every((q) => longKeys.has(key(q)))).toBe(true)
		expect(long.length).toBeGreaterThan(display.length)
	})
})

describe("tsunami layer on the verification world", () => {
	it("summarises per region, matches its events and writes statistics", () => {
		const { tsunamis, isLand, mesh } = world
		const struck = new Set<number>()
		const bins: Record<number, number> = {}
		let flooded = 0
		for (let r = 0; r < mesh.numRegions; r++) {
			if (tsunamis.heightM[r] > 0) {
				struck.add(r)
				expect(isLand[r]).toBe(1)
				expect(tsunamis.event[r]).toBeGreaterThanOrEqual(0)
				expect(tsunamis.arrivalMin[r]).toBeGreaterThanOrEqual(0)
				const cls = TSUNAMIS.severity(tsunamis.heightM[r])
				bins[cls] = (bins[cls] ?? 0) + 1
				if (tsunamis.depthM[r] > 0) flooded++
				expect(tsunamis.event[r]).toBeLessThan(tsunamis.events.length)
				expect(
					tsunamis.events[tsunamis.event[r]].maxHeightM,
				).toBeGreaterThanOrEqual(tsunamis.heightM[r] - 1e-3)
			} else {
				expect(tsunamis.event[r]).toBe(-1)
				expect(tsunamis.depthM[r]).toBe(0)
			}
		}
		const coastalLand = LANDMARKS.coastalLandMask({
			mesh,
			isLand,
			openWater,
		}).reduce((sum, c) => sum + c, 0)
		let inlandStruck = 0
		for (const r of struck)
			if (
				!mesh.adjList
					.subarray(mesh.adjOffset[r], mesh.adjOffset[r + 1])
					.some((nb) => openWater[nb])
			)
				inlandStruck++
		const started = performance.now()
		const again = TSUNAMIS.compute({
			mesh,
			elevationKm: world.elevation_km,
			isLand,
			openWater,
			relief: world.shore!.relief,
			quakes: EARTHQUAKES.lookback({
				segments: EARTHQUAKES.segments({
					mesh,
					boundary: world.boundary,
					...HAZARDS.quakeSeeds({ boundary: world.boundary, oceanic: "full" }),
					planetRadiusKm: world.params.planetRadiusKm,
				}),
				planetRadiusKm: world.params.planetRadiusKm,
				seed: world.params.seed,
				windows: { 7: 100, 8: 100, 9: 100 },
			}),
			eruptions: world.volcanism.eruptions,
			planetRadiusKm: world.params.planetRadiusKm,
		})
		const computeMs = performance.now() - started
		expect(again.events).toEqual(tsunamis.events)
		expect(again.heightM).toEqual(tsunamis.heightM)

		const causes = { quake: 0, eruption: 0 }
		for (const e of tsunamis.events) causes[e.cause]++
		mkdirSync("stats/tsunamis", { recursive: true })
		writeFileSync(
			"stats/tsunamis/summary.json",
			JSON.stringify(
				{
					seed: SEED,
					numPoints: NUM_POINTS,
					generationMs,
					computeMs,
					events: tsunamis.events.length,
					causes,
					coastalLandRegions: coastalLand,
					struckRegions: struck.size,
					struckShareOfCoastal: struck.size / coastalLand,
					inlandStruckRegions: inlandStruck,
					floodedRegions: flooded,
					severityBins: bins,
					share8mOrMore:
						((bins[4] ?? 0) + (bins[5] ?? 0) + (bins[6] ?? 0)) / coastalLand,
					largest: tsunamis.events.reduce((a, b) =>
						b.maxHeightM > a.maxHeightM ? b : a,
					),
				},
				null,
				2,
			),
		)
		expect(tsunamis.events.length).toBeGreaterThan(0)
	}, 900_000)
})

describe("tsunami hover rows", () => {
	it("lists the worst event for a struck region and nothing elsewhere", () => {
		const { tsunamis, mesh } = world
		const view = world as unknown as SerializedGenesisWorld
		const base = {
			world: view,
			colorMode: "dangerZones" as const,
			dangerSubMode: "tsunami",
			unitSystem: "metric" as const,
		}
		let worst = 0
		let dry = -1
		for (let r = 0; r < mesh.numRegions; r++) {
			if (tsunamis.heightM[r] > tsunamis.heightM[worst]) worst = r
			if (dry < 0 && tsunamis.heightM[r] === 0 && world.isLand[r]) dry = r
		}
		const rows = buildHoverTsunami({ ...base, region: worst })
		expect(rows.map((row) => row.label)).toEqual(
			expect.arrayContaining(["Tsunami", "Cause", "Occurred", "Arrives"]),
		)
		expect(rows[0].value).toContain("m (")
		expect(rows[0].color).not.toBeNull()
		expect(buildHoverTsunami({ ...base, region: dry })).toEqual([])
		expect(
			buildHoverTsunami({ ...base, region: worst, dangerSubMode: "volcanic" }),
		).toEqual([])
	})
})

describe("empty layer", () => {
	it("holds no events and no regions", () => {
		const empty = TSUNAMIS.empty({ numRegions: 5 })
		expect(empty.events).toEqual([])
		expect(Array.from(empty.heightM)).toEqual([0, 0, 0, 0, 0])
		expect(Array.from(empty.event)).toEqual([-1, -1, -1, -1, -1])
	})
})
