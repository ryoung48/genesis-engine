import { describe, expect, it } from "vitest"
import { DEFORMABLE_GROUND } from "@/model/geography/deformable-lid/ground"
import { CRUST } from "@/model/geography/tectonics/crust"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import type { GenesisWorld } from "@/model/pipelines/types"
import {
	landShare,
	rockShare,
	sedimentaryShare,
} from "@/test/tectonics/world-shares"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"
import { generateWorld } from "./world-cache"

const SEED = 77031
const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature
const world = generateWorld({ seed: SEED, worldAge: "deformableLid" })

function shareOf({
	of,
	that,
}: {
	of: (km: number) => boolean
	that: (km: number) => boolean
}): number {
	const { mesh, elevation_km } = world
	let whole = 0
	let part = 0
	elevation_km.forEach((km, r) => {
		if (!of(km)) return
		whole += mesh.regionArea[r]
		if (that(km)) part += mesh.regionArea[r]
	})
	return part / whole
}

function alignment({ mesh, elevation_km }: GenesisWorld): number {
	const { landCoverage, landDistribution, continentSizeVariety, roughness } =
		DEFAULT_WORLD_PARAMS
	const { heading } = DEFORMABLE_GROUND.build({
		mesh,
		seed: SEED,
		landCoverage,
		landDistribution,
		continentSizeVariety,
		roughness,
		maxElevKm: 6,
	})
	const { adjOffset, adjList, r_xyz } = mesh
	const rise = { along: 0, across: 0, pairsAlong: 0, pairsAcross: 0 }
	for (let r = 0; r < mesh.numRegions; r++) {
		if (elevation_km[r] <= 0) continue
		for (let k = adjOffset[r]; k < adjOffset[r + 1]; k++) {
			const nb = adjList[k]
			const step = [0, 1, 2].map((i) => r_xyz[3 * nb + i] - r_xyz[3 * r + i])
			const cos = Math.abs(
				step.reduce((sum, s, i) => sum + s * heading[3 * r + i], 0) /
					Math.hypot(...step),
			)
			const change = Math.abs(elevation_km[nb] - elevation_km[r])
			if (cos > 0.9) {
				rise.along += change
				rise.pairsAlong++
			} else if (cos < 0.45) {
				rise.across += change
				rise.pairsAcross++
			}
		}
	}
	return rise.across / rise.pairsAcross / (rise.along / rise.pairsAlong)
}

describe("deformable lid world", () => {
	it.each([
		{ asked: DEFAULT_WORLD_PARAMS.landCoverage, got: () => landShare(world) },
		...[0, 0.1, 0.85, 1].map((asked) => ({
			asked,
			got: () =>
				landShare(
					generateWorld({
						seed: SEED,
						worldAge: "deformableLid",
						landCoverage: asked,
						numPoints: 20000,
					}),
				),
		})),
	])("keeps a land coverage of $asked", ({ asked, got }) => {
		expect(Math.abs(got() - asked)).toBeLessThan(0.03)
	})

	it("carries folds and coronae but no plate forms", () => {
		const seen = new Set(world.terrainFeatures!.dominantFeature)
		expect([...seen].sort((a, b) => a - b)).toEqual([
			0,
			FEATURE.FOLD_RIDGES,
			FEATURE.HOTSPOT_VOLCANO,
			FEATURE.CORONA,
		])
		expect(world.presentTectonics!.crust.type.includes(CRUST.TYPE.ARC)).toBe(
			false,
		)
	})

	it("is low: most land under 1 km, and next to none over 3 km", () => {
		const land = (km: number) => km > 0
		expect(shareOf({ of: land, that: (km) => km < 1 })).toBeGreaterThan(0.8)
		expect(shareOf({ of: land, that: (km) => km > 1 })).toBeGreaterThan(0.05)
		expect(shareOf({ of: land, that: (km) => km > 3 })).toBeLessThan(0.002)
	})

	it("has a shallow sea with some deeper patches", () => {
		const deeper = shareOf({ of: (km) => km <= 0, that: (km) => km < -1 })
		expect(deeper).toBeGreaterThan(0.15)
		expect(deeper).toBeLessThan(0.45)
		expect(
			shareOf({ of: (km) => km <= 0, that: (km) => km < -3 }),
		).toBeLessThan(0.01)
	})

	it("is rugged across its folds and smoother along them", () => {
		expect(alignment(world)).toBeGreaterThan(1.4)
	})

	it("has many volcanoes on land and at sea", () => {
		const { sites } = world.presentTectonics!
		expect(sites.length).toBeGreaterThan(55)
		expect(sites.length).toBeLessThan(110)
		const onLand = sites.filter(({ kind }) => kind === "landHotspot").length
		expect(onLand).toBeGreaterThan(8)
		expect(sites.length - onLand).toBeGreaterThan(onLand)
	})

	it("stands on crust of one age with no old shield", () => {
		const { crust } = world.presentTectonics!
		expect(new Set(crust.formedAt).size).toBe(1)
		expect(crust.type.includes(CRUST.TYPE.CRATON)).toBe(false)
		for (const kind of ["shield", "greenstone"] as const)
			expect(rockShare({ world, kind })).toBe(0)
		expect(rockShare({ world, kind: "basalt" })).toBeGreaterThan(0.2)
		expect(sedimentaryShare(world)).toBeGreaterThan(0.08)
	})

	it("is settled", () => {
		expect(world.nations!.count).toBeGreaterThan(50)
	})

	it("has earthquakes under its folds but no plates", () => {
		expect(world.plates).toEqual([])
		expect(world.plateAssignment.every((plate) => plate === -1)).toBe(true)
		expect(world.seismicity!.quakes.length).toBeGreaterThan(0)
	})

	it("comes out the same for the same seed, whatever the plate count", () => {
		const again = generateWorld({
			seed: SEED,
			worldAge: "deformableLid",
			numPlates: 20,
		})
		expect(again.elevation_km).toEqual(world.elevation_km)
		expect(again.rock).toEqual(world.rock)
	})
})
