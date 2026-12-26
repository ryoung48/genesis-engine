import { describe, expect, it } from "vitest"
import { EPISODIC_GROUND } from "@/model/geography/episodic-lid/ground"
import { MARGINS } from "@/model/geography/episodic-lid/margins"
import type { Margin } from "@/model/geography/episodic-lid/margins/types"
import { DISCS } from "@/model/geography/lid/discs"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { CRUST } from "@/model/geography/tectonics/crust"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import { INLETS } from "@/model/geography/terrain/sea-level/inlets"
import {
	landShare,
	rockShare,
	sedimentaryShare,
} from "@/test/tectonics/world-shares"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"
import { generateWorld } from "./world-cache"

const SEED = 2
const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature
const world = generateWorld({ seed: SEED, worldAge: "episodicLid" })
const { landCoverage, landDistribution, continentSizeVariety, roughness } =
	DEFAULT_WORLD_PARAMS
const ground = EPISODIC_GROUND.build({
	mesh: world.mesh,
	seed: SEED,
	landCoverage,
	landDistribution,
	continentSizeVariety,
	roughness,
	maxElevKm: 6,
})
const nearest = DISCS.nearest(world.mesh)
const fronts = ground.margins.filter(({ shore }) => shore)
const curls = ground.margins.filter(({ shore }) => !shore)

function heights({ margin, km }: { margin: Margin; km: number }): number[] {
	const { shore, track } = margin
	const strip = shore!.stripKm
	const from = shore!.fromKm + (shore!.strip < 0 ? strip : 0) + 900
	const to = shore!.toKm - (shore!.strip > 0 ? strip : 0) - 900
	const out: number[] = []
	for (let along = from; along <= to; along += 4 * TRACKS.stepKm)
		out.push(
			world.elevation_km[
				nearest(MARGINS.beside({ walker: TRACKS.at({ track, km: along }), km }))
			],
		)
	return out
}

function shareAbove({
	values,
	least,
}: {
	values: number[]
	least: number
}): number {
	return values.filter((value) => value > least).length / values.length
}

describe("episodic lid world", () => {
	it.each([
		{ asked: landCoverage, got: () => landShare(world) },
		...[0, 0.1, 0.85, 1].map((asked) => ({
			asked,
			got: () =>
				landShare(
					generateWorld({
						seed: SEED,
						worldAge: "episodicLid",
						landCoverage: asked,
						numPoints: 20000,
					}),
				),
		})),
	])("keeps a land coverage of $asked", ({ asked, got }) => {
		expect(Math.abs(got() - asked)).toBeLessThan(0.03)
	})

	it("carries trenches, arcs, sutures and a spreading swell", () => {
		const seen = new Set(world.terrainFeatures!.dominantFeature)
		for (const feature of [
			FEATURE.TRENCH,
			FEATURE.VOLCANIC_ARC,
			FEATURE.ISLAND_ARC,
			FEATURE.FOLD_RIDGES,
			FEATURE.VOLCANIC_HIGHLAND,
			FEATURE.MID_OCEAN_RIDGE,
		])
			expect(seen.has(feature)).toBe(true)
		for (const feature of [
			FEATURE.FRACTURE_ZONE,
			FEATURE.CORONA,
			FEATURE.RIFT_VALLEY,
			FEATURE.IMPACT_CRATER,
		])
			expect(seen.has(feature)).toBe(false)
	})

	it("lines up trench, coast and mountains along every front", () => {
		expect(fronts.length).toBeGreaterThan(0)
		for (const margin of fronts) {
			expect(
				shareAbove({ values: heights({ margin, km: 0 }), least: -3.5 }),
			).toBeLessThan(0.1)
			expect(
				shareAbove({ values: heights({ margin, km: 200 }), least: 0 }),
			).toBeLessThan(0.05)
			expect(
				shareAbove({ values: heights({ margin, km: 700 }), least: 0 }),
			).toBeGreaterThan(0.9)
			expect(
				shareAbove({ values: heights({ margin, km: 960 }), least: 1 }),
			).toBeGreaterThan(0.75)
		}
	})

	it("curls an arc of separate islands around a shallower floor", () => {
		expect(curls.length).toBeGreaterThan(0)
		for (const { track, islands } of curls) {
			expect(track.lengthKm).toBeGreaterThan(4000)
			expect(islands.length).toBeGreaterThan(4)
		}
	})

	it("leaves no sea cut off from the ocean", () => {
		const { mesh, isLand } = world
		const { size } = INLETS.waterComponents({ mesh, isLand })
		const least = INLETS.maxPocketRegions(isLand)
		expect([...size].filter((cells) => cells >= least)).toHaveLength(1)
	})

	it("has volcanoes of every setting", () => {
		const { sites } = world.presentTectonics!
		expect(sites.length).toBeGreaterThan(35)
		expect(sites.length).toBeLessThan(75)
		for (const kind of ["andean", "arc", "rift", "landHotspot"] as const)
			expect(sites.filter((site) => site.kind === kind).length).toBeGreaterThan(
				4,
			)
	})

	it("stands on old cores with young arcs", () => {
		const { crust } = world.presentTectonics!
		expect(crust.type.includes(CRUST.TYPE.CRATON)).toBe(true)
		expect(crust.type.includes(CRUST.TYPE.ARC)).toBe(true)
		const old = (["shield", "greenstone"] as const).reduce(
			(sum, kind) => sum + rockShare({ world, kind }),
			0,
		)
		expect(old).toBeGreaterThan(0.2)
		expect(sedimentaryShare(world)).toBeGreaterThan(0.2)
		expect(rockShare({ world, kind: "volcanic" })).toBeGreaterThan(0.01)
	})

	it("is settled", () => {
		expect(world.nations!.count).toBeGreaterThan(50)
	})

	it("has great earthquakes at its trenches but no plates", () => {
		expect(world.plates).toEqual([])
		expect(world.plateAssignment.every((plate) => plate === -1)).toBe(true)
		const { quakes } = world.seismicity!
		expect(quakes.some(({ setting }) => setting === "subduction")).toBe(true)
	})

	it("comes out the same for the same seed, whatever the plate count", () => {
		const again = generateWorld({
			seed: SEED,
			worldAge: "episodicLid",
			numPlates: 20,
		})
		expect(again.elevation_km).toEqual(world.elevation_km)
		expect(again.rock).toEqual(world.rock)
	})
})
