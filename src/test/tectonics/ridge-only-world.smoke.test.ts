import { describe, expect, it } from "vitest"
import { DISCS } from "@/model/geography/lid/discs"
import { RIDGE_ARMS } from "@/model/geography/ridge-only/arms"
import { RIDGE_ONLY_GROUND } from "@/model/geography/ridge-only/ground"
import { CRUST } from "@/model/geography/tectonics/crust"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import { INLETS } from "@/model/geography/terrain/sea-level/inlets"
import { MESH } from "@/model/mesh"
import { VEC3 } from "@/model/shared/math/vec3"
import { RNG } from "@/model/shared/random/rng"
import { SPREAD } from "@/model/shared/spread"
import { landShare, sedimentaryShare } from "@/test/tectonics/world-shares"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"
import { generateWorld } from "./world-cache"

const SEED = 2
const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature
const world = generateWorld({ seed: SEED, worldAge: "ridgeOnly" })
const { landCoverage, landDistribution, continentSizeVariety, roughness } =
	DEFAULT_WORLD_PARAMS
const shared = { seed: SEED, landCoverage, roughness, maxElevKm: 6 }
const ground = RIDGE_ONLY_GROUND.build({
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

function continents(shape: {
	landDistribution: number
	continentSizeVariety: number
}): number[] {
	const { heightKm } = RIDGE_ONLY_GROUND.build({
		mesh: smallMesh,
		...shared,
		...shape,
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

function wetVents({
	sites,
	space,
}: NonNullable<typeof world.presentTectonics>) {
	return sites.map(({ cell }) =>
		nearest(VEC3.at({ xyz: space.mesh.r_xyz, cell })),
	)
}

describe("ridge-only sluggish lid world", () => {
	it.each([
		{ asked: landCoverage, got: () => landShare(world) },
		...[0, 0.1, 0.6, 0.85, 1].map((asked) => ({
			asked,
			got: () =>
				landShare(
					generateWorld({
						seed: SEED,
						worldAge: "ridgeOnly",
						landCoverage: asked,
						numPoints: 20000,
					}),
				),
		})),
	])("keeps a land coverage of $asked", ({ asked, got }) => {
		expect(Math.abs(got() - asked)).toBeLessThan(0.03)
	})

	it("carries plateaus, folds, a sea ridge and hotspot islands, and nothing that sinks", () => {
		const seen = new Set(world.terrainFeatures!.dominantFeature)
		for (const feature of [
			FEATURE.PLATEAU_UPLIFT,
			FEATURE.FOLD_RIDGES,
			FEATURE.MID_OCEAN_RIDGE,
			FEATURE.HOTSPOT_VOLCANO,
		])
			expect(seen.has(feature)).toBe(true)
		for (const feature of [
			FEATURE.TRENCH,
			FEATURE.ISLAND_ARC,
			FEATURE.VOLCANIC_ARC,
			FEATURE.BACK_ARC_BASIN,
			FEATURE.CORONA,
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
			expect(ratio(0)).toBeLessThan(1.5)
			expect(ratio(1)).toBeGreaterThan(3)
		}
	})

	it("varies the number of arms from seed to seed", () => {
		const counts = Array.from({ length: 24 }, (_, i) =>
			RIDGE_ARMS.plan({
				seed: i + 1,
				shape: { landCoverage, landDistribution: 0, continentSizeVariety },
			}).map(({ arms }) => arms.length),
		).flat()
		for (const arms of [2, 3, 4, 5]) expect(counts).toContain(arms)
		expect(Math.max(...counts)).toBe(5)
	})

	it("rises to its highest ground where the arms meet", () => {
		const tops = ground.bodies.map(
			({ core }) => world.elevation_km[nearest(core)],
		)
		for (const top of tops) expect(top).toBeGreaterThan(1.2)
		const tips = ground.bodies.flatMap(({ arms }) =>
			arms.map(({ track }) =>
				Math.max(
					0,
					world.elevation_km[
						nearest(
							track.points[Math.round(0.9 * (track.points.length - 1))].at,
						)
					],
				),
			),
		)
		expect(tips.reduce((sum, top) => sum + top, 0) / tips.length).toBeLessThan(
			0.7 * (tops.reduce((sum, top) => sum + top, 0) / tops.length),
		)
	})

	it("lays a long, drowned ridge at every land coverage", () => {
		expect(
			ground.ridges.reduce((sum, { track }) => sum + track.lengthKm, 0),
		).toBeGreaterThan(9000)
		const crest = ground.ridges.flatMap(({ track }) => track.points)
		const dry = crest.filter(({ at }) => world.isLand[nearest(at)]).length
		expect(dry).toBeLessThan(0.08 * crest.length)
		for (const shape of [
			{ landCoverage: 0.85, landDistribution },
			{ landCoverage, landDistribution: 1 },
		])
			expect(
				RIDGE_ONLY_GROUND.build({
					mesh: smallMesh,
					continentSizeVariety,
					...shared,
					...shape,
				}).ridges.length,
			).toBeGreaterThan(0)
	})

	it("keeps every volcano off the continents", () => {
		const vents = wetVents(world.presentTectonics!)
		expect(vents.length).toBeGreaterThan(8)
		expect(vents.length).toBeLessThan(45)
		for (const r of vents) expect(ground.inlandKm[r]).toBeLessThan(0)
	})

	it("leaves no sea cut off from the ocean", () => {
		const { mesh, isLand } = world
		const { size } = INLETS.waterComponents({ mesh, isLand })
		const least = INLETS.maxPocketRegions(isLand)
		expect([...size].filter((cells) => cells >= least)).toHaveLength(1)
	})

	it("closes its plates", () => {
		expect(world.plates.length).toBeGreaterThan(3)
		expect(world.plateAssignment.every((plate) => plate >= 0)).toBe(true)
	})

	it("stands on old cores and folds, with no arc crust", () => {
		const { crust } = world.presentTectonics!
		expect(crust.type.includes(CRUST.TYPE.CRATON)).toBe(true)
		expect(crust.oroType.includes(CRUST.OROGENY.HIMALAYAN)).toBe(true)
		expect(crust.type.includes(CRUST.TYPE.ARC)).toBe(false)
		expect(sedimentaryShare(world)).toBeGreaterThan(0.25)
	})

	it("is settled", () => {
		expect(world.nations!.count).toBeGreaterThan(50)
	})

	it("has earthquakes, none of them from subduction", () => {
		const settings = new Set(
			world.seismicity!.quakes.map(({ setting }) => setting),
		)
		expect(settings.size).toBeGreaterThan(1)
		expect(settings.has("subduction")).toBe(false)
	})

	it("comes out the same for the same seed, whatever the plate count", () => {
		const again = generateWorld({
			seed: SEED,
			worldAge: "ridgeOnly",
			numPlates: 20,
		})
		expect(again.elevation_km).toEqual(world.elevation_km)
		expect(again.rock).toEqual(world.rock)
	})
})
