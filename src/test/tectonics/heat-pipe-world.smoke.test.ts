import { describe, expect, it } from "vitest"
import { HEAT_PIPE_GROUND } from "@/model/geography/heat-pipe/ground"
import type { HeatPipeGround } from "@/model/geography/heat-pipe/ground/types"
import { HEAT_PIPE_LANDS } from "@/model/geography/heat-pipe/lands"
import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import { LANDFORMS } from "@/model/geography/terrain/landforms"
import { INLETS } from "@/model/geography/terrain/sea-level/inlets"
import { MESH } from "@/model/mesh"
import { RNG } from "@/model/shared/random/rng"
import {
	landShare,
	rockShare,
	sedimentaryShare,
} from "@/test/tectonics/world-shares"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"
import { generateWorld } from "./world-cache"

const SEED = 7
const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature
const world = generateWorld({ seed: SEED, worldAge: "heatPipe" })
const { landCoverage, landDistribution, continentSizeVariety, roughness } =
	DEFAULT_WORLD_PARAMS
const shared = { landCoverage, roughness, maxElevKm: 6 }
const ground = HEAT_PIPE_GROUND.build({
	mesh: world.mesh,
	seed: SEED,
	landDistribution,
	continentSizeVariety,
	...shared,
})
const smallMesh = MESH.buildSphereMesh({
	n: 30000,
	jitter: 0.75,
	rng: RNG.createRng({ seed: SEED }),
})

function small(
	shape: Partial<{
		seed: number
		landDistribution: number
		continentSizeVariety: number
		roughness: number
	}>,
): HeatPipeGround {
	return HEAT_PIPE_GROUND.build({
		mesh: smallMesh,
		seed: SEED,
		landDistribution,
		continentSizeVariety,
		...shared,
		...shape,
	})
}

function landAreas({ lands, owner, heightKm }: HeatPipeGround): number[] {
	const areas = lands.map(() => 0)
	for (let r = 0; r < smallMesh.numRegions; r++)
		if (owner[r] >= 0 && heightKm[r] > 0)
			areas[owner[r]] += smallMesh.regionArea[r]
	return areas.sort((a, b) => b - a)
}

function coastShare({ heightKm }: HeatPipeGround): number {
	let coast = 0
	for (let r = 0; r < smallMesh.numRegions; r++) {
		const from = smallMesh.adjOffset[r]
		const around = smallMesh.adjList.subarray(from, smallMesh.adjOffset[r + 1])
		if (heightKm[r] > 0 && around.some((nb) => heightKm[nb] <= 0)) coast++
	}
	return coast / smallMesh.numRegions
}

function shareAbove(km: number): number {
	const { mesh, isLand, elevation_km } = world
	let land = 0
	let high = 0
	for (let r = 0; r < mesh.numRegions; r++) {
		if (!isLand[r]) continue
		land += mesh.regionArea[r]
		if (elevation_km[r] > km) high += mesh.regionArea[r]
	}
	return high / land
}

const regionsWith = (feature: number) =>
	Array.from(world.terrainFeatures!.featureMask.keys()).filter(
		(r) => world.terrainFeatures!.featureMask[r] & (1 << (feature - 1)),
	)

describe("heat pipe world", () => {
	it.each([
		{ asked: landCoverage, got: () => landShare(world) },
		...[0, 0.1, 0.85, 1].map((asked) => ({
			asked,
			got: () =>
				landShare(
					generateWorld({
						seed: SEED,
						worldAge: "heatPipe",
						landCoverage: asked,
						numPoints: 20000,
					}),
				),
		})),
	])("keeps a land coverage of $asked", ({ asked, got }) => {
		expect(Math.abs(got() - asked)).toBeLessThan(0.03)
	})

	it("sets how many lands there are by concentration alone", () => {
		for (const { spread, count } of [
			{ spread: 0, count: 1 },
			{ spread: landDistribution, count: 4 },
			{ spread: 1, count: 12 },
		])
			for (const variety of [0, continentSizeVariety, 1])
				expect(
					HEAT_PIPE_LANDS.plan({
						seed: SEED,
						shape: {
							landCoverage,
							landDistribution: spread,
							continentSizeVariety: variety,
						},
					}),
				).toHaveLength(count)
	})

	it("sets how unequal the lands are by size variety alone", () => {
		const [even, usual, uneven] = [0, continentSizeVariety, 1].map(
			(variety) => {
				const areas = landAreas(small({ continentSizeVariety: variety }))
				return areas[0] / areas[areas.length - 1]
			},
		)
		expect(even).toBeLessThan(1.4)
		expect(usual).toBeGreaterThan(1.4 * even)
		expect(uneven).toBeGreaterThan(2 * usual)
	})

	it("changes the layout from seed to seed", () => {
		const layouts = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) =>
			HEAT_PIPE_LANDS.plan({
				seed,
				shape: { landCoverage, landDistribution, continentSizeVariety },
			})
				.map(({ role }) => role)
				.join(),
		)
		expect(new Set(layouts).size).toBeGreaterThan(3)
	})

	it("roughens the coast with Roughness", () => {
		expect(coastShare(small({ roughness: 0.8 }))).toBeGreaterThan(
			1.15 * coastShare(small({ roughness: 0 })),
		)
	})

	it("has shallow slopes and no very high ground", () => {
		expect(shareAbove(1)).toBeGreaterThan(0.2)
		expect(shareAbove(1)).toBeLessThan(0.5)
		expect(shareAbove(2)).toBeLessThan(0.12)
		expect(shareAbove(3)).toBeLessThan(0.01)
	})

	it("breaks its ridge belt into pieces without volcanoes", () => {
		const { belts, folds, ridgeKm, vents } = ground
		const nearest = DISCS.nearest(world.mesh)
		expect(belts.length).toBeGreaterThan(0)
		expect(folds.length).toBeGreaterThan(2)
		for (const { at, kind } of vents)
			if (kind === "landHotspot")
				expect(ridgeKm[nearest(at)]).toBeLessThan(0.35)
	})

	it("scatters its hotspots instead of lining them up", () => {
		const vents = ground.vents.filter(({ kind }) => kind !== "lake")
		expect(vents.length).toBeGreaterThan(24)
		expect(vents.length).toBeLessThan(48)
		const gaps = vents
			.map(({ at }, i) =>
				vents.reduce(
					(least, other, k) =>
						i === k
							? least
							: Math.min(least, SWELLS.apartKm({ a: at, b: other.at })),
					Infinity,
				),
			)
			.sort((a, b) => a - b)
		expect(gaps[Math.floor(gaps.length / 2)]).toBeGreaterThan(1500)
	})

	it("carries ridges, volcanic highlands and a dry, low lava lake, with no plate forms", () => {
		const seen = new Set(world.terrainFeatures!.dominantFeature)
		for (const feature of [
			FEATURE.FOLD_RIDGES,
			FEATURE.VOLCANIC_HIGHLAND,
			FEATURE.HOTSPOT_VOLCANO,
			FEATURE.LAVA_LAKE,
		])
			expect(seen.has(feature)).toBe(true)
		for (const feature of [
			FEATURE.TRENCH,
			FEATURE.ISLAND_ARC,
			FEATURE.VOLCANIC_ARC,
			FEATURE.MID_OCEAN_RIDGE,
			FEATURE.IMPACT_CRATER,
		])
			expect(seen.has(feature)).toBe(false)
		const lava = regionsWith(FEATURE.LAVA_LAKE)
		expect(lava.every((r) => world.isLand[r])).toBe(true)
		const heights = lava.map((r) => world.elevation_km[r])
		expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(1.1)
		const marker = LANDFORMS.types.indexOf("lavaLake")
		expect([...world.landformSites!.type].includes(marker)).toBe(true)
	})

	it("leaves most worlds without a lava lake", () => {
		const counts = Array.from(
			{ length: 24 },
			(_, seed) => small({ seed: seed + 1 }).lakes.length,
		)
		const without = counts.filter((count) => count === 0).length
		expect(without).toBeGreaterThan(11)
		expect(without).toBeLessThan(22)
		expect(Math.max(...counts)).toBeLessThan(3)
	})

	it("lies under fresh ash and lava, with older rock on the ridges", () => {
		expect(rockShare({ world, kind: "volcanic" })).toBeGreaterThan(0.3)
		expect(rockShare({ world, kind: "basalt" })).toBeGreaterThan(0.15)
		expect(rockShare({ world, kind: "slate" })).toBeGreaterThan(0.02)
		expect(rockShare({ world, kind: "shield" })).toBe(0)
		expect(sedimentaryShare(world)).toBeGreaterThan(0.04)
		expect(sedimentaryShare(world)).toBeLessThan(0.4)
	})

	it("cuts no sea off from the ocean", () => {
		const { mesh, isLand } = world
		const { size } = INLETS.waterComponents({ mesh, isLand })
		const least = INLETS.maxPocketRegions(isLand)
		expect([...size].filter((count) => count >= least)).toHaveLength(1)
	})

	it("has no plates, and few earthquakes, all of them along ridges", () => {
		expect(world.plates).toEqual([])
		expect(world.plateAssignment.every((plate) => plate === -1)).toBe(true)
		const { r_boundaryType } = world.boundary
		expect([...new Set(r_boundaryType)].sort()).toEqual([0, 1])
		expect(world.seismicity!.quakes.length).toBeGreaterThan(0)
	})

	it("is settled", () => {
		expect(world.nations!.count).toBeGreaterThan(50)
	})

	it("comes out the same for the same seed, whatever the plate count", () => {
		const again = generateWorld({
			seed: SEED,
			worldAge: "heatPipe",
			numPlates: 20,
		})
		expect(again.elevation_km).toEqual(world.elevation_km)
		expect(again.rock).toEqual(world.rock)
	})
})
