import { describe, expect, it } from "vitest"
import { CRUST } from "@/model/geography/tectonics/crust"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import {
	landShare,
	rockShare,
	sedimentaryShare,
} from "@/test/tectonics/world-shares"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"
import { generateWorld } from "./world-cache"

const SEED = 77031
const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature
const world = generateWorld({ seed: SEED, worldAge: "dripPlume" })

describe("drip-and-plume world", () => {
	it.each([
		{ asked: DEFAULT_WORLD_PARAMS.landCoverage, got: () => landShare(world) },
		...[0, 0.1, 0.7, 1].map((asked) => ({
			asked,
			got: () =>
				landShare(
					generateWorld({
						seed: SEED,
						worldAge: "dripPlume",
						landCoverage: asked,
						numPoints: 20000,
					}),
				),
		})),
	])("keeps a land coverage of $asked", ({ asked, got }) => {
		expect(Math.abs(got() - asked)).toBeLessThan(0.05)
	})

	it("carries volcanic highlands, coronae and craters but no plate or rift forms", () => {
		const seen = new Set(world.terrainFeatures!.dominantFeature)
		expect([...seen].sort((a, b) => a - b)).toEqual([
			0,
			FEATURE.HOTSPOT_VOLCANO,
			FEATURE.IMPACT_CRATER,
			FEATURE.VOLCANIC_HIGHLAND,
			FEATURE.CORONA,
		])
		const { crust, sites } = world.presentTectonics!
		expect(crust.type.includes(CRUST.TYPE.ARC)).toBe(false)
		expect(
			sites.every(({ kind }) => kind === "hotspot" || kind === "landHotspot"),
		).toBe(true)
	})

	it("keeps its volcanoes on high ground", () => {
		const { sites, edifices, volcano } = world.presentTectonics!
		const summits = edifices.flatMap(({ primary, siteIndex }, i) =>
			primary && sites[siteIndex].kind === "landHotspot"
				? [world.elevation_km[volcano!.ventRegion[i]]]
				: [],
		)
		const high = summits.filter((km) => km > 1).length
		expect(high / summits.length).toBeGreaterThan(0.75)
	})

	it("stands on lava with old greenstone ground and sediment between", () => {
		expect(rockShare({ world, kind: "basalt" })).toBeGreaterThan(0.25)
		expect(rockShare({ world, kind: "greenstone" })).toBeGreaterThan(0.08)
		expect(rockShare({ world, kind: "anorthosite" })).toBe(0)
		expect(sedimentaryShare(world)).toBeGreaterThan(0.12)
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
			worldAge: "dripPlume",
			numPlates: 20,
		})
		expect(again.elevation_km).toEqual(world.elevation_km)
		expect(again.rock).toEqual(world.rock)
	})
})
