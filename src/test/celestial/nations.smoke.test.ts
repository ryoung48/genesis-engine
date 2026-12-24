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

	it("seats every nation on a naturally habitable temperate homeworld", () => {
		const galaxy = spawn({ seed: 1, size: 2000, techScale: "established-ftl" })
		const natural = GALAXY_SYSTEMS.buildPackedGalaxyStars({
			galaxySeed: galaxy.seed,
			numSystems: galaxy.numSystems,
			r_edge: galaxy.r_edge,
		})
		expect(galaxy.starSpectralClass).toEqual(natural.starSpectralClass)
		const { minK, maxK } = PLANET.temperateBandK
		for (const systemIndex of galaxy.nationSeeds) {
			const [bulk, opened] = [true, false].map((skipNaming) =>
				GALAXY_SYSTEMS.generate({
					galaxySeed: galaxy.seed,
					systemIndex,
					isCapital: true,
					skipNaming,
					packed: galaxy,
				}).stars[0]!.bodies.filter((body) => body.isMainWorld),
			)
			expect(bulk).toHaveLength(1)
			const homeworld = bulk![0]!
			expect(homeworld.idx).toBe(-1)
			expect(homeworld.habitability!.code).toBeGreaterThanOrEqual(5)
			expect(homeworld.temperatureEstimate!.mean).toBeGreaterThan(minK)
			expect(homeworld.temperatureEstimate!.mean).toBeLessThanOrEqual(maxK)
			expect(opened![0]!.orbitalDistanceAU).toBe(homeworld.orbitalDistanceAU)
			expect(opened![0]!.habitability).toEqual(homeworld.habitability)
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
