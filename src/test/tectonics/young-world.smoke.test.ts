import { describe, expect, it } from "vitest"
import { CRUST } from "@/model/geography/tectonics/crust"
import { TERRAIN_FEATURES } from "@/model/geography/tectonics/terrain-features"
import { ROCKS } from "@/model/geography/terrain/rocks"
import type { GenesisWorld } from "@/model/pipelines/types"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"
import { generateWorld } from "./world-cache"

const SEED = 77031
const FEATURE = TERRAIN_FEATURES.genesisTerrainFeature
const world = generateWorld({ seed: SEED, worldAge: "young" })

function landShare({ mesh, isLand }: GenesisWorld): number {
	let land = 0
	for (let r = 0; r < mesh.numRegions; r++)
		if (isLand[r]) land += mesh.regionArea[r]
	return land / (4 * Math.PI)
}

function rockShare(kind: (typeof ROCKS.kinds)[number]): number {
	const code = ROCKS.kinds.indexOf(kind)
	let land = 0
	let found = 0
	for (let r = 0; r < world.mesh.numRegions; r++) {
		if (!world.isLand[r]) continue
		land++
		if (world.rock[r] === code) found++
	}
	return found / land
}

describe("young world", () => {
	it("keeps the land coverage asked for", () => {
		expect(
			Math.abs(landShare(world) - DEFAULT_WORLD_PARAMS.landCoverage),
		).toBeLessThan(0.05)
	})

	it("has shallow seas and finite heights", () => {
		let sea = 0
		let deep = 0
		for (let r = 0; r < world.mesh.numRegions; r++) {
			expect(Number.isFinite(world.elevation_km[r])).toBe(true)
			if (world.isLand[r]) continue
			sea++
			if (world.elevation_km[r] < -3) deep++
		}
		expect(deep / sea).toBeLessThan(0.1)
	})

	it("carries craters and rifts but no plate margins", () => {
		const seen = new Set(world.terrainFeatures.dominantFeature)
		expect(seen.has(FEATURE.IMPACT_CRATER)).toBe(true)
		expect(seen.has(FEATURE.EXPANSION_RIDGE)).toBe(true)
		expect(seen.has(FEATURE.ANORTHOSITE_HIGHLAND)).toBe(true)
		const { crust, sites } = world.presentTectonics!
		expect(crust.type.includes(CRUST.TYPE.ARC)).toBe(false)
		expect(sites.every(({ kind }) => kind !== "arc" && kind !== "andean")).toBe(
			true,
		)
		expect(sites.some(({ kind }) => kind === "rift")).toBe(true)
	})

	it("stands on anorthosite highlands and basalt lowlands", () => {
		expect(rockShare("anorthosite")).toBeGreaterThan(0.25)
		expect(rockShare("basalt")).toBeGreaterThan(0.15)
	})

	it("is settled", () => {
		expect(world.nations!.count).toBeGreaterThan(50)
	})

	it("has no plates", () => {
		expect(world.plates).toEqual([])
		expect(world.plateAssignment.every((plate) => plate === -1)).toBe(true)
	})

	it("comes out the same for the same seed, whatever the plate count", () => {
		const again = generateWorld({
			seed: SEED,
			worldAge: "young",
			numPlates: 20,
		})
		expect(again.elevation_km).toEqual(world.elevation_km)
		expect(again.rock).toEqual(world.rock)
	})
})
