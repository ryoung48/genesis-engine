import { describe, expect, it } from "vitest"
import { DISTRIBUTED_GROUND } from "@/model/geography/distributed/ground"
import type { DistributedGround } from "@/model/geography/distributed/ground/types"
import type { ArcPiece } from "@/model/geography/distributed/isles/types"
import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { CRUST } from "@/model/geography/tectonics/crust"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import { INLETS } from "@/model/geography/terrain/sea-level/inlets"
import { MESH } from "@/model/mesh"
import { VEC3 } from "@/model/shared/math/vec3"
import { RNG } from "@/model/shared/random/rng"
import { landShare, sedimentaryShare } from "@/test/tectonics/world-shares"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"
import { generateWorld } from "./world-cache"

const SEED = 5
const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature
const world = generateWorld({ seed: SEED, worldAge: "distributed" })
const { landCoverage, landDistribution, continentSizeVariety, roughness } =
	DEFAULT_WORLD_PARAMS
const shared = { seed: SEED, landCoverage, roughness, maxElevKm: 6 }
const ground = DISTRIBUTED_GROUND.build({
	mesh: world.mesh,
	landDistribution,
	continentSizeVariety,
	...shared,
})
const nearest = DISCS.nearest(world.mesh)
const smallMesh = MESH.buildSphereMesh({
	n: 30000,
	jitter: 0.75,
	rng: RNG.createRng({ seed: SEED }),
})

function small(
	shape: Partial<{
		landDistribution: number
		continentSizeVariety: number
		roughness: number
	}>,
): DistributedGround {
	return DISTRIBUTED_GROUND.build({
		mesh: smallMesh,
		landDistribution,
		continentSizeVariety,
		...shared,
		...shape,
	})
}

function continentAreas({
	bodies,
	owner,
	heightKm,
}: DistributedGround): number[] {
	const areas = bodies.map(() => 0)
	for (let r = 0; r < smallMesh.numRegions; r++)
		if (owner[r] >= 0 && heightKm[r] > 0)
			areas[owner[r]] += smallMesh.regionArea[r]
	return areas.sort((a, b) => b - a)
}

function coastShare({ heightKm }: DistributedGround): number {
	let coast = 0
	for (let r = 0; r < smallMesh.numRegions; r++) {
		const from = smallMesh.adjOffset[r]
		const around = smallMesh.adjList.subarray(from, smallMesh.adjOffset[r + 1])
		if (heightKm[r] > 0 && around.some((nb) => heightKm[nb] <= 0)) coast++
	}
	return coast / smallMesh.numRegions
}

function heightsBeside({
	piece: { track },
	km,
}: {
	piece: ArcPiece
	km: number
}): number[] {
	const out: number[] = []
	for (let along = 600; along < track.lengthKm - 600; along += 120) {
		const { at, along: ahead } = TRACKS.at({ track, km: along })
		const beside = WALKS.stride({
			at,
			along: VEC3.cross({ a: at, b: ahead }),
			km,
		})
		out.push(world.elevation_km[nearest(beside.at)])
	}
	return out
}

const mean = (values: number[]) =>
	values.reduce((sum, value) => sum + value, 0) / values.length

describe("distributed deformation world", () => {
	it.each([
		{ asked: landCoverage, got: () => landShare(world) },
		...[0, 0.1, 0.85, 1].map((asked) => ({
			asked,
			got: () =>
				landShare(
					generateWorld({
						seed: SEED,
						worldAge: "distributed",
						landCoverage: asked,
						numPoints: 20000,
					}),
				),
		})),
	])("keeps a land coverage of $asked", ({ asked, got }) => {
		expect(Math.abs(got() - asked)).toBeLessThan(0.03)
	})

	it("carries trenches, arcs, folds, drowned rifts and upwellings", () => {
		const seen = new Set(world.terrainFeatures!.dominantFeature)
		for (const feature of [
			FEATURE.TRENCH,
			FEATURE.ISLAND_ARC,
			FEATURE.VOLCANIC_ARC,
			FEATURE.FOLD_RIDGES,
			FEATURE.RIFT_VALLEY,
			FEATURE.HOTSPOT_VOLCANO,
		])
			expect(seen.has(feature)).toBe(true)
		for (const feature of [
			FEATURE.MID_OCEAN_RIDGE,
			FEATURE.FRACTURE_ZONE,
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
					continentAreas(
						small({ landDistribution: spread, continentSizeVariety: variety }),
					),
				).toHaveLength(count)
	})

	it("sets how unequal the continents are by variety alone", () => {
		for (const spread of [0.25, 0.6]) {
			const ratio = (variety: number) => {
				const areas = continentAreas(
					small({ landDistribution: spread, continentSizeVariety: variety }),
				)
				return areas[0] / areas[areas.length - 1]
			}
			expect(ratio(0)).toBeLessThan(1.5)
			expect(ratio(1)).toBeGreaterThan(3.5)
		}
	})

	it("breaks up its coasts more as roughness rises", () => {
		const [smooth, usual, rough] = [0, roughness, 0.8].map((value) =>
			coastShare(small({ roughness: value })),
		)
		expect(usual).toBeGreaterThan(smooth)
		expect(rough).toBeGreaterThan(usual)
	})

	it("links its arcs, with a trench outside and a raised line inside", () => {
		const { pieces, net } = ground
		const totalKm = pieces.reduce((sum, { track }) => sum + track.lengthKm, 0)
		expect(totalKm).toBeGreaterThan(60000)
		const touches = (a: number, b: number) =>
			[net.arcs[a], net.arcs[b]].some(({ track: { points } }, i) =>
				[points[0], points[points.length - 1]].some((end) =>
					net.arcs[i === 0 ? b : a].track.points.some(
						({ at }) => SWELLS.apartKm({ a: end.at, b: at }) < 200,
					),
				),
			)
		const linked = net.arcs.filter((_, a) =>
			net.arcs.some((_, b) => a !== b && touches(a, b)),
		)
		expect(linked.length).toBeGreaterThan(0.7 * net.arcs.length)
		for (const piece of pieces.filter(({ track }) => track.lengthKm > 3000)) {
			const [outside, trench, inside] = [-900, 0, 350].map((km) =>
				mean(heightsBeside({ piece, km })),
			)
			expect(trench).toBeLessThan(outside - 0.7)
			expect(trench).toBeLessThan(inside - 3)
		}
	})

	it("keeps its land off the trenches", () => {
		const spots = ground.pieces.flatMap(({ track }) => track.points)
		const dry = spots.filter(({ at }) => world.isLand[nearest(at)])
		expect(dry.length).toBeLessThan(0.03 * spots.length)
	})

	it("splits the back of its continents into strips", () => {
		const strips = ground.bodies.flatMap(({ strands }) =>
			strands.filter(({ strip }) => strip),
		)
		expect(strips.length).toBeGreaterThan(8)
		let land = 0
		let stretched = 0
		for (let r = 0; r < world.mesh.numRegions; r++) {
			if (!world.isLand[r]) continue
			land++
			if (ground.stretched[r]) stretched++
		}
		expect(stretched).toBeGreaterThan(0.06 * land)
	})

	it("raises one great knot on each continent", () => {
		for (const { ranges } of ground.bodies) {
			const { track } = ranges[0]
			const { at } = TRACKS.at({ track, km: 0.5 * track.lengthKm })
			expect(world.elevation_km[nearest(at)]).toBeGreaterThan(2)
		}
	})

	it("fills the globe with small, whole plates parted by the arcs", () => {
		expect(world.plates.length).toBeGreaterThan(24)
		expect(world.plateAssignment.every((plate) => plate >= 0)).toBe(true)
		for (const { track } of ground.pieces) {
			const { at, along } = TRACKS.at({ track, km: 0.5 * track.lengthKm })
			const [over, under] = [300, -300].map(
				(km) =>
					world.plateAssignment[
						nearest(
							WALKS.stride({ at, along: VEC3.cross({ a: at, b: along }), km })
								.at,
						)
					],
			)
			expect(over).not.toBe(under)
		}
	})

	it("leaves no sea cut off from the ocean", () => {
		const { mesh, isLand } = world
		const { size } = INLETS.waterComponents({ mesh, isLand })
		const least = INLETS.maxPocketRegions(isLand)
		expect([...size].filter((cells) => cells >= least)).toHaveLength(1)
	})

	it("scatters volcanoes along the arcs and over the open sea", () => {
		const kinds = world.presentTectonics!.sites.map(({ kind }) => kind)
		expect(kinds.filter((kind) => kind === "arc").length).toBeGreaterThan(30)
		expect(kinds.filter((kind) => kind === "hotspot").length).toBeGreaterThan(
			25,
		)
	})

	it("stands on old cores with arcs, coastal ranges and folds", () => {
		const { crust } = world.presentTectonics!
		expect(crust.type.includes(CRUST.TYPE.CRATON)).toBe(true)
		expect(crust.type.includes(CRUST.TYPE.ARC)).toBe(true)
		expect(crust.oroType.includes(CRUST.OROGENY.ANDEAN)).toBe(true)
		expect(crust.oroType.includes(CRUST.OROGENY.HIMALAYAN)).toBe(true)
		expect(sedimentaryShare(world)).toBeGreaterThan(0.25)
	})

	it("is settled", () => {
		expect(world.nations!.count).toBeGreaterThan(50)
	})

	it("has earthquakes at its trenches and where plates part", () => {
		const settings = new Set(
			world.seismicity!.quakes.map(({ setting }) => setting),
		)
		expect(settings.has("subduction")).toBe(true)
		expect(settings.size).toBeGreaterThan(1)
	})

	it("comes out the same for the same seed, whatever the plate count", () => {
		const again = generateWorld({
			seed: SEED,
			worldAge: "distributed",
			numPlates: 20,
		})
		expect(again.elevation_km).toEqual(world.elevation_km)
		expect(again.rock).toEqual(world.rock)
	})
})
