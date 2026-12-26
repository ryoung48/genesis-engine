import { describe, expect, it } from "vitest"
import { CRUST } from "@/model/geography/tectonics/crust"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import { INLETS } from "@/model/geography/terrain/sea-level/inlets"
import type { GenesisWorld } from "@/model/pipelines/types"
import { landShare, rockShare } from "@/test/tectonics/world-shares"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"
import { generateWorld } from "./world-cache"

const SEED = 77031
const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature
const world = generateWorld({ seed: SEED, worldAge: "stagnantLid" })

function cutOffRifts({ mesh, elevation_km, terrainFeatures }: GenesisWorld) {
	const rift = 1 << (FEATURE.RIFT_VALLEY - 1)
	const isLand = Uint8Array.from(elevation_km, (km) => (km > 0 ? 1 : 0))
	const { label, size } = INLETS.waterComponents({ mesh, isLand })
	const flooded = new Map<number, number>()
	terrainFeatures!.featureMask.forEach((mask, r) => {
		if (mask & rift && !isLand[r])
			flooded.set(label[r], (flooded.get(label[r]) ?? 0) + 1)
	})
	const open = [...flooded].filter(
		([id, cells]) => size[id] - cells >= INLETS.maxPocketRegions(isLand),
	)
	return { open: open.length, cutOff: flooded.size - open.length }
}

describe("stagnant lid world", () => {
	it.each([
		{ seed: SEED, landCoverage: 0.85 },
		{ seed: 1, landCoverage: 0.3 },
	])("opens its flooded rifts into the sea at $landCoverage land", (params) => {
		const { open, cutOff } = cutOffRifts(
			generateWorld({ ...params, worldAge: "stagnantLid", numPoints: 100000 }),
		)
		expect(open).toBeGreaterThan(0)
		expect(cutOff).toBe(0)
	})

	it.each([
		{ asked: DEFAULT_WORLD_PARAMS.landCoverage, got: () => landShare(world) },
		...[0, 0.1, 0.85, 1].map((asked) => ({
			asked,
			got: () =>
				landShare(
					generateWorld({
						seed: SEED,
						worldAge: "stagnantLid",
						landCoverage: asked,
						numPoints: 20000,
					}),
				),
		})),
	])("keeps a land coverage of $asked", ({ asked, got }) => {
		expect(Math.abs(got() - asked)).toBeLessThan(0.03)
	})

	it("carries bulges, rifts, valleys and craters but no plate forms", () => {
		const seen = new Set(world.terrainFeatures!.dominantFeature)
		expect([...seen].sort((a, b) => a - b)).toEqual([
			0,
			FEATURE.RIFT_VALLEY,
			FEATURE.HOTSPOT_VOLCANO,
			FEATURE.IMPACT_CRATER,
			FEATURE.VOLCANIC_HIGHLAND,
			FEATURE.VALLEY_NETWORK,
		])
		expect(world.presentTectonics!.crust.type.includes(CRUST.TYPE.ARC)).toBe(
			false,
		)
	})

	it("has a handful of volcanoes, all high on the bulges", () => {
		const { sites, edifices, volcano } = world.presentTectonics!
		expect(sites.length).toBeGreaterThan(1)
		expect(sites.length).toBeLessThan(16)
		edifices.forEach(({ primary }, i) => {
			if (primary)
				expect(world.elevation_km[volcano!.ventRegion[i]]).toBeGreaterThan(2.5)
		})
	})

	it("keeps few lakes on its silted plains", () => {
		const { lakeKind } = world.rivers!
		let lakes = 0
		for (const kind of lakeKind) if (kind > 0) lakes++
		expect(lakes / world.mesh.numRegions).toBeLessThan(0.01)
	})

	it("stands on old shield, sediment plains and basalt bulges", () => {
		expect(rockShare({ world, kind: "basalt" })).toBeGreaterThan(0.1)
		expect(rockShare({ world, kind: "shale" })).toBeGreaterThan(0.1)
		expect(
			rockShare({ world, kind: "shield" }) +
				rockShare({ world, kind: "greenstone" }),
		).toBeGreaterThan(0.15)
		expect(rockShare({ world, kind: "anorthosite" })).toBe(0)
	})

	it("is settled", () => {
		expect(world.nations!.count).toBeGreaterThan(50)
	})

	it("has no plates, boundaries or earthquakes", () => {
		expect(world.plates).toEqual([])
		expect(world.plateAssignment.every((plate) => plate === -1)).toBe(true)
		expect(world.boundary.r_boundaryType.every((type) => type === 0)).toBe(true)
		expect(world.seismicity!.quakes).toEqual([])
	})

	it("comes out the same for the same seed, whatever the plate count", () => {
		const again = generateWorld({
			seed: SEED,
			worldAge: "stagnantLid",
			numPlates: 20,
		})
		expect(again.elevation_km).toEqual(world.elevation_km)
		expect(again.rock).toEqual(world.rock)
	})
})
