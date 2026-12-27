import { describe, expect, it } from "vitest"
import { SWELLS } from "@/model/geography/lid/swells"
import { SQUISHY_GROUND } from "@/model/geography/squishy-lid/ground"
import { CRUST } from "@/model/geography/tectonics/crust"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import { VEC3 } from "@/model/shared/math/vec3"
import {
	cutOffRifts,
	landShare,
	rockShare,
	sedimentaryShare,
} from "@/test/tectonics/world-shares"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"
import { generateWorld } from "./world-cache"

const SEED = 77031
const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature
const world = generateWorld({ seed: SEED, worldAge: "squishyLid" })

const PLANNED_SEED = 2
const planned = generateWorld({ seed: PLANNED_SEED, worldAge: "squishyLid" })
const ground = SQUISHY_GROUND.build({
	...DEFAULT_WORLD_PARAMS,
	mesh: planned.mesh,
	seed: PLANNED_SEED,
	maxElevKm: 6,
})

describe("squishy lid world", () => {
	it.each([
		{ seed: SEED, landCoverage: 0.6 },
		{ seed: 2, landCoverage: 0.3 },
	])("opens its flooded rifts into the sea at $landCoverage land", (params) => {
		const { open, cutOff } = cutOffRifts(
			generateWorld({ ...params, worldAge: "squishyLid", numPoints: 60000 }),
		)
		expect(open).toBeGreaterThan(0)
		expect(cutOff).toBe(0)
	})

	it("brings its new rifts ashore well apart", () => {
		const { rifts } = ground
		const nearCoast = rifts
			.filter(({ fresh }) => fresh)
			.map(({ track, halfKm }) => track.points[halfKm.indexOf(0, 1)].at)
		expect(nearCoast.length).toBeGreaterThan(1)
		nearCoast.forEach((a, i) => {
			for (const b of nearCoast.slice(i + 1))
				expect(SWELLS.apartKm({ a, b })).toBeGreaterThan(1700)
		})
	})

	it.each([
		{ asked: DEFAULT_WORLD_PARAMS.landCoverage, got: () => landShare(world) },
		...[0, 0.1, 0.85, 1].map((asked) => ({
			asked,
			got: () =>
				landShare(
					generateWorld({
						seed: SEED,
						worldAge: "squishyLid",
						landCoverage: asked,
						numPoints: 20000,
					}),
				),
		})),
	])("keeps a land coverage of $asked", ({ asked, got }) => {
		expect(Math.abs(got() - asked)).toBeLessThan(0.03)
	})

	it("carries plateaus, rifts, coronae and highlands but no plate forms", () => {
		const seen = new Set(world.terrainFeatures!.dominantFeature)
		expect([...seen].sort((a, b) => a - b)).toEqual([
			0,
			FEATURE.RIFT_VALLEY,
			FEATURE.PLATEAU_UPLIFT,
			FEATURE.HOTSPOT_VOLCANO,
			FEATURE.EXPANSION_RIDGE,
			FEATURE.VOLCANIC_HIGHLAND,
			FEATURE.CORONA,
		])
		expect(world.presentTectonics!.crust.type.includes(CRUST.TYPE.ARC)).toBe(
			false,
		)
	})

	it("winds its plateaus instead of running them straight", () => {
		const plateaus = ground.folds.filter(
			({ plateau, flare }) => plateau && flare[1] > flare[0],
		)
		expect(plateaus.length).toBeGreaterThan(0)
		for (const { track } of plateaus) {
			const straightKm = SWELLS.apartKm({
				a: track.points[0].at,
				b: track.points[track.points.length - 1].at,
			})
			expect(track.lengthKm / straightKm).toBeGreaterThan(1.05)
		}
	})

	it("lifts a few crests on its largest corona, with most of it low", () => {
		const { mesh, elevation_km } = planned
		const largest = ground.coronae.reduce((a, b) =>
			b.radiusKm > a.radiusKm ? b : a,
		)
		const rim = Array.from({ length: mesh.numRegions }, (_, r) => r).filter(
			(r) =>
				elevation_km[r] > 0 &&
				Math.abs(
					SWELLS.apartKm({
						a: largest.at,
						b: VEC3.at({ xyz: mesh.r_xyz, cell: r }),
					}) /
						largest.radiusKm -
						1,
				) < 0.18,
		)
		const high = rim.filter((r) => elevation_km[r] >= 1).length / rim.length
		expect(high).toBeGreaterThan(0.03)
		expect(high).toBeLessThan(0.3)
	})

	it("has deep rifts in a shallower sea", () => {
		let sea = 0
		let deep = 0
		world.elevation_km.forEach((km, r) => {
			if (world.isLand[r]) return
			sea++
			if (km < -3) deep++
		})
		expect(deep / sea).toBeGreaterThan(0.08)
		expect(deep / sea).toBeLessThan(0.35)
	})

	it("has many volcanoes along rifts and on highlands and rings", () => {
		const { sites } = world.presentTectonics!
		expect(sites.length).toBeGreaterThan(30)
		expect(sites.length).toBeLessThan(80)
		expect(new Set(sites.map(({ kind }) => kind))).toEqual(
			new Set(["landHotspot", "rift", "hotspot"]),
		)
	})

	it("stands on old shield, squeezed metamorphic plateaus and basalt", () => {
		expect(rockShare({ world, kind: "basalt" })).toBeGreaterThan(0.1)
		expect(
			rockShare({ world, kind: "shield" }) +
				rockShare({ world, kind: "greenstone" }),
		).toBeGreaterThan(0.1)
		expect(
			rockShare({ world, kind: "gneiss" }) +
				rockShare({ world, kind: "slate" }) +
				rockShare({ world, kind: "granite" }),
		).toBeGreaterThan(0.05)
		expect(sedimentaryShare(world)).toBeGreaterThan(0.12)
	})

	it("is settled", () => {
		expect(world.nations!.count).toBeGreaterThan(50)
	})

	it("has earthquakes on its rifts but no plates", () => {
		expect(world.plates).toEqual([])
		expect(world.plateAssignment.every((plate) => plate === -1)).toBe(true)
		expect(
			world.boundary.r_boundaryType.every((type) => type === 0 || type === 2),
		).toBe(true)
		expect(world.seismicity!.quakes.length).toBeGreaterThan(0)
	})

	it("comes out the same for the same seed, whatever the plate count", () => {
		const again = generateWorld({
			seed: SEED,
			worldAge: "squishyLid",
			numPlates: 20,
		})
		expect(again.elevation_km).toEqual(world.elevation_km)
		expect(again.rock).toEqual(world.rock)
	})
})
