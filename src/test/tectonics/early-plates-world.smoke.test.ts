import { describe, expect, it } from "vitest"
import { EARLY_CONTINENTS } from "@/model/geography/early-plates/continents"
import { EARLY_GROUND } from "@/model/geography/early-plates/ground"
import type { EarlyGround } from "@/model/geography/early-plates/ground/types"
import type { ChainPiece } from "@/model/geography/early-plates/isles/types"
import { DISCS } from "@/model/geography/lid/discs"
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
const world = generateWorld({ seed: SEED, worldAge: "earlyPlates" })
const { landCoverage, landDistribution, continentSizeVariety, roughness } =
	DEFAULT_WORLD_PARAMS
const shared = { seed: SEED, landCoverage, roughness, maxElevKm: 6 }
const ground = EARLY_GROUND.build({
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
): EarlyGround {
	return EARLY_GROUND.build({
		mesh: smallMesh,
		landDistribution,
		continentSizeVariety,
		...shared,
		...shape,
	})
}

function continentAreas({
	continents,
	owner,
	heightKm,
}: EarlyGround): number[] {
	const areas = continents.map(() => 0)
	for (let r = 0; r < smallMesh.numRegions; r++)
		if (owner[r] >= 0 && heightKm[r] > 0)
			areas[owner[r]] += smallMesh.regionArea[r]
	return areas.sort((a, b) => b - a)
}

function coastShare({ heightKm }: EarlyGround): number {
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
	piece: ChainPiece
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
const share = (values: number[], wanted: (value: number) => boolean) =>
	values.filter(wanted).length / values.length

describe("early plates world", () => {
	it.each([
		{ asked: landCoverage, got: () => landShare(world) },
		...[0, 0.1, 0.85, 1].map((asked) => ({
			asked,
			got: () =>
				landShare(
					generateWorld({
						seed: SEED,
						worldAge: "earlyPlates",
						landCoverage: asked,
						numPoints: 20000,
					}),
				),
		})),
	])("keeps a land coverage of $asked", ({ asked, got }) => {
		expect(Math.abs(got() - asked)).toBeLessThan(0.03)
	})

	it("carries trenches, arcs, coastal belts, a suture, ridges and a hotspot trail", () => {
		const seen = new Set(world.terrainFeatures!.dominantFeature)
		for (const feature of [
			FEATURE.TRENCH,
			FEATURE.ISLAND_ARC,
			FEATURE.VOLCANIC_ARC,
			FEATURE.FOLD_RIDGES,
			FEATURE.MID_OCEAN_RIDGE,
			FEATURE.HOTSPOT_VOLCANO,
		])
			expect(seen.has(feature)).toBe(true)
		for (const feature of [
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
					).filter((area) => area > 0),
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
			expect(ratio(0)).toBeLessThan(1.4)
			expect(ratio(1)).toBeGreaterThan(3.5)
		}
	})

	it("arranges its lands and trenches differently from seed to seed", () => {
		const layouts = Array.from({ length: 12 }, (_, seed) =>
			EARLY_CONTINENTS.plan({
				seed,
				shape: { landCoverage, landDistribution, continentSizeVariety },
			}),
		)
		const linked = layouts.filter(({ continents }) => {
			const chains = continents.flatMap(({ front }) =>
				front ? [front.chain] : [],
			)
			return new Set(chains).size < chains.length
		})
		expect(linked.length).toBeGreaterThan(1)
		expect(linked.length).toBeLessThan(11)
		expect(
			new Set(layouts.map(({ continents }) => continents[0].role)).size,
		).toBe(3)
	})

	it("scatters its arc islands across the arc, not in one row", () => {
		const { mesh } = world
		const offKm: number[] = []
		for (let r = 0; r < mesh.numRegions; r++)
			if (ground.arcKm[r] > 0 && world.isLand[r])
				offKm.push(
					Math.min(
						...ground.pieces.map(({ acrossKm }) => Math.abs(acrossKm[r])),
					),
				)
		expect(share(offKm, (km) => km < 520)).toBeGreaterThan(0.2)
		expect(share(offKm, (km) => km > 800)).toBeGreaterThan(0.1)
	})

	it("draws rougher coasts with more roughness", () => {
		expect(coastShare(small({ roughness: 0.8 }))).toBeGreaterThan(
			1.1 * coastShare(small({ roughness: 0 })),
		)
	})

	it("runs one long trench past two continents, deep and clear of land", () => {
		const longest = ground.pieces.reduce((best, piece) =>
			piece.track.lengthKm > best.track.lengthKm ? piece : best,
		)
		expect(longest.track.lengthKm).toBeGreaterThan(20000)
		expect(
			ground.continents.filter(
				({ front }) => front?.chain === longest.arc.track,
			),
		).toHaveLength(2)
		const floor = heightsBeside({ piece: longest, km: 0 })
		expect(share(floor, (km) => km > 0)).toBeLessThan(0.02)
		expect(mean(floor)).toBeLessThan(-5.5)
		expect(mean(heightsBeside({ piece: longest, km: 600 }))).toBeGreaterThan(-1)
	})

	it("raises a belt behind the main coast that is broad but low", () => {
		const { front, ranges } = ground.continents.find(
			({ role }) => role === "main",
		)!
		const { track, halfKm } = ranges.find(({ coastal }) => coastal)!
		const spine = track.points.map(({ at }) => world.elevation_km[nearest(at)])
		expect(track.lengthKm).toBeGreaterThan(0.6 * front!.lengthKm)
		expect(2 * halfKm[3]).toBeGreaterThan(1100)
		expect(mean(spine)).toBeGreaterThan(1)
		expect(mean(spine)).toBeLessThan(2)
		const land = world.elevation_km.filter((_, r) => world.isLand[r])
		expect(share([...land], (km) => km > 3)).toBeLessThan(0.01)
	})

	it("joins a second land to the first along a thin range", () => {
		expect(ground.collisions.length).toBeGreaterThan(0)
		const crest = ground.collisions.flatMap(({ track }) =>
			track.points.map(({ at }) => world.elevation_km[nearest(at)]),
		)
		expect(mean(crest)).toBeGreaterThan(0.9)
	})

	it("starts a sea ridge in the gulf of a parting continent", () => {
		expect(ground.ridges.length).toBeGreaterThan(1)
		const rooted = ground.ridges.find(({ rooted }) => rooted)!
		const { rift } = ground.continents.find(({ role }) => role === "rifted")!
		expect(rooted.track.points[0].at).toEqual(rift!.points[0].at)
		const crest = rooted.track.points
			.slice(-60)
			.map(({ at }) => world.elevation_km[nearest(at)])
		expect(mean(crest)).toBeGreaterThan(-3)
		expect(mean(crest)).toBeLessThan(-0.5)
	})

	it("leaves no sea cut off from the ocean", () => {
		const { mesh, isLand } = world
		const { size } = INLETS.waterComponents({ mesh, isLand })
		const least = INLETS.maxPocketRegions(isLand)
		expect([...size].filter((cells) => cells >= least)).toHaveLength(1)
	})

	it("closes its plates, with a trench between two of them", () => {
		expect(world.plates.length).toBeGreaterThan(4)
		expect(world.plateAssignment.every((plate) => plate >= 0)).toBe(true)
		for (const { track } of ground.pieces) {
			const sides = [-250, 250].map((km) =>
				track.points.slice(10, -10).map(({ at, along }) => {
					const beside = WALKS.stride({
						at,
						along: VEC3.cross({ a: at, b: along }),
						km,
					})
					return world.plateAssignment[nearest(beside.at)]
				}),
			)
			expect(
				share(
					sides[0].map((plate, i) => plate - sides[1][i]),
					(gap) => gap === 0,
				),
			).toBeLessThan(0.05)
		}
	})

	it("stands on old cores with young belts", () => {
		const { crust } = world.presentTectonics!
		expect(crust.type.includes(CRUST.TYPE.CRATON)).toBe(true)
		expect(crust.oroType.includes(CRUST.OROGENY.ANDEAN)).toBe(true)
		expect(crust.oroType.includes(CRUST.OROGENY.HIMALAYAN)).toBe(true)
		const cratons = crust.formedAt.filter(
			(_, c) => crust.type[c] === CRUST.TYPE.CRATON,
		)
		expect(Math.max(...cratons)).toBeLessThan(-2500)
		expect(sedimentaryShare(world)).toBeGreaterThan(0.25)
	})

	it("dates its belts, still moving at the plate edges and long quiet inland", () => {
		const { crust } = world.presentTectonics!
		const cells = (kind: number) =>
			[...crust.oroType.keys()].filter((c) => crust.oroType[c] === kind)
		const coast = cells(CRUST.OROGENY.ANDEAN)
		expect(coast.every((c) => crust.oroLast[c] === 0)).toBe(true)
		expect(share(coast, (c) => crust.oroStart[c] <= -140)).toBe(1)
		const inland = cells(CRUST.OROGENY.HIMALAYAN)
		const live = share(inland, (c) => crust.oroLast[c] === 0)
		expect(live).toBeGreaterThan(0.05)
		expect(live).toBeLessThan(0.95)
		expect(inland.every((c) => crust.oroStart[c] < crust.oroLast[c])).toBe(true)
		expect(inland.every((c) => crust.thickKm[c] > 0)).toBe(true)
	})

	it("is settled", () => {
		expect(world.nations!.count).toBeGreaterThan(50)
	})

	it("has earthquakes at its trenches, ridges and sutures", () => {
		const settings = new Set(
			world.seismicity!.quakes.map(({ setting }) => setting),
		)
		for (const setting of ["subduction", "continentalCollision"] as const)
			expect(settings.has(setting)).toBe(true)
	})

	it("comes out the same for the same seed, whatever the plate count", () => {
		const again = generateWorld({
			seed: SEED,
			worldAge: "earlyPlates",
			numPlates: 20,
		})
		expect(again.elevation_km).toEqual(world.elevation_km)
		expect(again.rock).toEqual(world.rock)
	})
})
