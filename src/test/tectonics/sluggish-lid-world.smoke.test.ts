import { describe, expect, it } from "vitest"
import { DISCS } from "@/model/geography/lid/discs"
import { WALKS } from "@/model/geography/lid/walks"
import { SLUGGISH_GROUND } from "@/model/geography/sluggish-lid/ground"
import type { SeaLine } from "@/model/geography/sluggish-lid/lines/types"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { CRUST } from "@/model/geography/tectonics/crust"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import { INLETS } from "@/model/geography/terrain/sea-level/inlets"
import { MESH } from "@/model/mesh"
import { VEC3 } from "@/model/shared/math/vec3"
import { RNG } from "@/model/shared/random/rng"
import { SPREAD } from "@/model/shared/spread"
import {
	landShare,
	rockShare,
	sedimentaryShare,
} from "@/test/tectonics/world-shares"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"
import { generateWorld } from "./world-cache"

const SEED = 2
const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature
const world = generateWorld({ seed: SEED, worldAge: "sluggishLid" })
const { landCoverage, landDistribution, continentSizeVariety, roughness } =
	DEFAULT_WORLD_PARAMS
const shared = { seed: SEED, landCoverage, roughness, maxElevKm: 6 }
const ground = SLUGGISH_GROUND.build({
	mesh: world.mesh,
	landDistribution,
	continentSizeVariety,
	...shared,
})
const nearest = DISCS.nearest(world.mesh)
const smallMesh = MESH.buildSphereMesh({
	n: 40000,
	jitter: 0.75,
	rng: RNG.createRng({ seed: SEED }),
})

function regionsBeside({ line, km }: { line: SeaLine; km: number }): number[] {
	const { track } = line
	const out: number[] = []
	for (let along = 900; along < track.lengthKm - 900; along += 240) {
		const { at, along: ahead } = TRACKS.at({ track, km: along })
		out.push(
			nearest(
				WALKS.stride({ at, along: VEC3.cross({ a: at, b: ahead }), km }).at,
			),
		)
	}
	return out
}

function continents(shape: {
	landDistribution: number
	continentSizeVariety: number
}): number[] {
	const { heightKm } = SLUGGISH_GROUND.build({
		mesh: smallMesh,
		...shape,
		...shared,
	})
	const areas = SPREAD.components({
		mesh: smallMesh,
		isMember: (r) => heightKm[r] > 0,
		canConnect: () => true,
	}).cells.map((cells) =>
		cells.reduce((sum, r) => sum + smallMesh.regionArea[r], 0),
	)
	const land = areas.reduce((sum, area) => sum + area, 0)
	return areas.filter((area) => area > 0.035 * land).sort((a, b) => b - a)
}

describe("sluggish lid world", () => {
	it.each([
		{ asked: landCoverage, got: () => landShare(world) },
		...[0, 0.1, 0.85, 1].map((asked) => ({
			asked,
			got: () =>
				landShare(
					generateWorld({
						seed: SEED,
						worldAge: "sluggishLid",
						landCoverage: asked,
						numPoints: 20000,
					}),
				),
		})),
	])("keeps a land coverage of $asked", ({ asked, got }) => {
		expect(Math.abs(got() - asked)).toBeLessThan(0.03)
	})

	it("carries trenches, arcs, broad folds and a high sea ridge", () => {
		const seen = new Set(world.terrainFeatures!.dominantFeature)
		for (const feature of [
			FEATURE.TRENCH,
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

	it("sets how many continents there are by concentration alone", () => {
		for (const { spread, count } of [
			{ spread: 0, count: 1 },
			{ spread: 0.25, count: 3 },
			{ spread: 0.6, count: 5 },
		])
			for (const variety of [0, 1])
				expect(
					continents({
						landDistribution: spread,
						continentSizeVariety: variety,
					}),
				).toHaveLength(count)
	})

	it("sets how unequal the continents are by variety alone", () => {
		for (const spread of [0.25, 0.6]) {
			const ratio = (variety: number) => {
				const areas = continents({
					landDistribution: spread,
					continentSizeVariety: variety,
				})
				return areas[0] / areas[areas.length - 1]
			}
			expect(ratio(0)).toBeLessThan(1.4)
			expect(ratio(1)).toBeGreaterThan(2.5)
		}
	})

	it("puts islands on both sides of a deep trench", () => {
		const { trenches } = ground.lines
		expect(trenches.length).toBeGreaterThan(0)
		for (const line of trenches) {
			const deep = regionsBeside({ line, km: 0 }).filter(
				(r) => world.elevation_km[r] < -5.5,
			)
			expect(deep.length).toBeGreaterThan(
				0.8 * regionsBeside({ line, km: 0 }).length,
			)
			for (const side of [-1, 1]) {
				const shoal = [500, 650, 800].flatMap((km) =>
					regionsBeside({ line, km: side * km }).filter(
						(r) => world.elevation_km[r] > -2.5,
					),
				)
				expect(shoal.length).toBeGreaterThan(8)
			}
		}
	})

	it("raises broad highlands along the belts and islands on the ridge", () => {
		for (const { track, halfKm } of ground.belts.filter(
			({ lesser }) => !lesser,
		)) {
			const high = track.points.filter(
				({ at }) => world.elevation_km[nearest(at)] > 1,
			)
			expect(high.length).toBeGreaterThan(0.75 * track.points.length)
			expect(halfKm).toBeGreaterThan(600)
		}
		const crest = ground.lines.ridges.flatMap((line) =>
			regionsBeside({ line, km: 0 }),
		)
		const dry = crest.filter((r) => world.elevation_km[r] > 0).length
		expect(dry).toBeGreaterThan(0.1 * crest.length)
		expect(dry).toBeLessThan(0.8 * crest.length)
	})

	it("closes its plates, with a trench or ridge between two of them", () => {
		expect(world.plates.length).toBeGreaterThan(4)
		expect(world.plateAssignment.every((plate) => plate >= 0)).toBe(true)
		for (const line of [...ground.lines.trenches, ...ground.lines.ridges]) {
			const left = regionsBeside({ line, km: 250 })
			const right = regionsBeside({ line, km: -250 })
			const parted = left.filter(
				(r, i) => world.plateAssignment[r] !== world.plateAssignment[right[i]],
			)
			expect(parted).toHaveLength(left.length)
		}
	})

	it("leaves no sea cut off from the ocean", () => {
		const { mesh, isLand } = world
		const { size } = INLETS.waterComponents({ mesh, isLand })
		const least = INLETS.maxPocketRegions(isLand)
		expect([...size].filter((cells) => cells >= least)).toHaveLength(1)
	})

	it("has few volcanoes, none of them on the continents", () => {
		const { sites, space } = world.presentTectonics!
		expect(sites.length).toBeGreaterThan(18)
		expect(sites.length).toBeLessThan(50)
		for (const { cell } of sites)
			expect(
				ground.inlandKm[nearest(VEC3.at({ xyz: space.mesh.r_xyz, cell }))],
			).toBeLessThan(0)
	})

	it("stands on old cores with young folds", () => {
		const { crust } = world.presentTectonics!
		expect(crust.type.includes(CRUST.TYPE.CRATON)).toBe(true)
		expect(crust.oroType.includes(CRUST.OROGENY.HIMALAYAN)).toBe(true)
		expect(rockShare({ world, kind: "basalt" })).toBeGreaterThan(0.02)
		expect(sedimentaryShare(world)).toBeGreaterThan(0.25)
	})

	it("is settled", () => {
		expect(world.nations!.count).toBeGreaterThan(50)
	})

	it("has earthquakes at its trenches, belts and quiet plate edges", () => {
		const settings = new Set(
			world.seismicity!.quakes.map(({ setting }) => setting),
		)
		for (const setting of [
			"subduction",
			"continentalCollision",
			"oceanicTransform",
		] as const)
			expect(settings.has(setting)).toBe(true)
	})

	it("comes out the same for the same seed, whatever the plate count", () => {
		const again = generateWorld({
			seed: SEED,
			worldAge: "sluggishLid",
			numPlates: 20,
		})
		expect(again.elevation_km).toEqual(world.elevation_km)
		expect(again.rock).toEqual(world.rock)
	})
})
