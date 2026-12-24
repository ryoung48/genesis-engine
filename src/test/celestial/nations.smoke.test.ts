import { describe, expect, it } from "vitest"
import { GALAXY } from "@/model/celestial/galaxy"
import type { TechScale } from "@/model/celestial/galaxy/nations/types"
import { GALAXY_SYSTEMS } from "@/model/celestial/galaxy/systems"
import { GALAXY_TOPOLOGY } from "@/model/celestial/galaxy/topology"
import { PLANET } from "@/model/celestial/planet"

const SCALES: TechScale[] = ["early-ftl", "established-ftl", "mature-ftl"]

function spawn({
	seed,
	size,
	techScale,
}: {
	seed: number
	size: number
	techScale: TechScale
}) {
	return GALAXY.spawn({
		size,
		seed,
		techScale,
		radius: { min: 4000, max: 13000 },
		dimensions: { w: 52000, h: 52000 },
		eccentricityInner: 0.85,
		eccentricityOuter: 0.95,
		angleWindPerUnit: 0.0004,
		pertN: 2,
		pertAmp: 40,
	}).galaxy
}

function claimedShare(galaxy: ReturnType<typeof spawn>): number {
	const claimed = galaxy.nationAssignment.filter((nation) => nation >= 0).length
	return claimed / galaxy.r_edge.filter((edge) => edge === 0).length
}

describe("galaxy nations", () => {
	it("claims more of the galaxy as travel improves, and all of it once mature", () => {
		for (const seed of [1, 2, 3]) {
			const [early, established, mature] = SCALES.map((techScale) =>
				claimedShare(spawn({ seed, size: 2000, techScale })),
			)
			expect(early).toBeLessThan(0.35)
			expect(established).toBeGreaterThan(early!)
			expect(established).toBeLessThan(0.9)
			expect(mature).toBe(1)
		}
	})

	it("keeps every nation connected to its own capital", () => {
		const galaxy = spawn({ seed: 1, size: 2000, techScale: "established-ftl" })
		const { laneAdjOffset, laneAdjList } = GALAXY_TOPOLOGY.buildLaneCSR(galaxy)
		galaxy.nationSeeds.forEach((capital, nation) => {
			const reached = new Set([capital])
			for (const system of reached)
				for (
					let lane = laneAdjOffset[system]!;
					lane < laneAdjOffset[system + 1]!;
					lane++
				)
					if (galaxy.nationAssignment[laneAdjList[lane]!] === nation)
						reached.add(laneAdjList[lane]!)
			expect(reached.size).toBe(galaxy.nationSize[nation])
		})
	})

	it("keeps capitals at least four lanes apart and in place at every tech scale", () => {
		const galaxies = SCALES.map((techScale) =>
			spawn({ seed: 1, size: 2000, techScale }),
		)
		const galaxy = galaxies[0]!
		for (const other of galaxies)
			expect(other.nationSeeds).toEqual(galaxy.nationSeeds)
		const { laneAdjOffset, laneAdjList } = GALAXY_TOPOLOGY.buildLaneCSR(galaxy)
		const capitals = new Set(galaxy.nationSeeds)
		for (const capital of capitals) {
			const near = new Set([capital])
			for (let step = 0; step < 3; step++)
				for (const system of [...near])
					for (const neighbor of laneAdjList.subarray(
						laneAdjOffset[system]!,
						laneAdjOffset[system + 1]!,
					))
						near.add(neighbor)
			expect([...near].filter((system) => capitals.has(system))).toEqual([
				capital,
			])
		}
	})

	it("gives every nation a temperate homeworld around a lone star", () => {
		const galaxy = spawn({ seed: 1, size: 2000, techScale: "established-ftl" })
		const { minK, maxK } = PLANET.temperateBandK
		for (const systemIndex of galaxy.nationSeeds) {
			const { stars } = GALAXY_SYSTEMS.generate({
				galaxySeed: galaxy.seed,
				systemIndex,
				isCapital: true,
				skipNaming: true,
				packed: galaxy,
			})
			expect(stars).toHaveLength(1)
			const homeworlds = stars[0]!.bodies.filter((body) => body.isMainWorld)
			expect(homeworlds).toHaveLength(1)
			expect(homeworlds[0]!.temperatureEstimate!.mean).toBeGreaterThan(minK)
			expect(homeworlds[0]!.temperatureEstimate!.mean).toBeLessThanOrEqual(maxK)
		}
	})

	it("still gives a tiny galaxy a nation with a homeworld", () => {
		for (let seed = 1; seed <= 20; seed++) {
			const galaxy = spawn({ seed, size: 50, techScale: "established-ftl" })
			expect(galaxy.nationSeeds.length).toBeGreaterThan(0)
			for (const systemIndex of galaxy.nationSeeds)
				expect(
					GALAXY_SYSTEMS.generate({
						galaxySeed: seed,
						systemIndex,
						isCapital: true,
						skipNaming: true,
						packed: galaxy,
					}).stars[0]!.bodies.filter((body) => body.isMainWorld),
				).toHaveLength(1)
		}
	})
})
