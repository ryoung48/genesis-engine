import { describe, expect, it } from "vitest"
import { GALAXY } from "@/model/celestial/galaxy"
import type { TechScale } from "@/model/celestial/galaxy/nations/types"
import { GALAXY_SYSTEMS } from "@/model/celestial/galaxy/systems"

const SCALES: TechScale[] = ["early-ftl", "established-ftl", "mature-ftl"]

function spawn(techScale: TechScale) {
	return GALAXY.spawn({
		size: 1000,
		seed: 3,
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

const galaxies = SCALES.map(spawn)

describe("galactic colonies", () => {
	it("settles more worlds as the tech scale rises", () => {
		const counts = galaxies.map(
			({ colonies, nationSeeds }) =>
				colonies.system.length - nationSeeds.length,
		)
		expect(counts[0]).toBeGreaterThan(0)
		expect(counts[1]).toBeGreaterThan(counts[0]! * 3)
		expect(counts[2]).toBeGreaterThan(counts[1]! * 1.5)
	})

	it("lists every homeworld first, then one colony per owned system", () => {
		for (const { colonies, nationSeeds, nationAssignment } of galaxies) {
			expect(colonies.system.subarray(0, nationSeeds.length)).toEqual(
				nationSeeds,
			)
			expect(new Set(colonies.system).size).toBe(colonies.system.length)
			colonies.system.forEach((system, colony) => {
				expect(colonies.nation[colony]).toBe(nationAssignment[system])
				expect(colonies.lanesFromCapital[colony] === 0).toBe(
					colony < nationSeeds.length,
				)
			})
		}
	})

	it("points each colony at the world the system view generates", () => {
		for (const galaxy of galaxies) {
			const { colonies, nationSeeds } = galaxy
			colonies.system.forEach((systemIndex, colony) => {
				const isCapital = colony < nationSeeds.length
				const body = GALAXY_SYSTEMS.generate({
					galaxySeed: galaxy.seed,
					systemIndex,
					nationIndex: colonies.nation[colony]!,
					isCapital,
					packed: galaxy,
					skipNaming: true,
				}).stars[colonies.starIndex[colony]!]!.bodies[
					colonies.bodyIndex[colony]!
				]!
				const moonIndex = colonies.moonIndex[colony]!
				const world = moonIndex < 0 ? body : body.moons[moonIndex]!
				expect(world.habitability?.code).toBe(colonies.habitability[colony])
				expect(body.isMainWorld).toBe(isCapital)
			})
		}
	})

	it("needs better worlds farther from the capital", () => {
		const { colonies, nationSeeds } = galaxies[2]!
		for (
			let colony = nationSeeds.length;
			colony < colonies.system.length;
			colony++
		)
			expect(colonies.habitability[colony]).toBeGreaterThanOrEqual(
				2 + Math.floor(colonies.lanesFromCapital[colony]! / 4),
			)
	})

	it("seats sectors on colonies before using stand-ins", () => {
		for (const { colonies, sectorState } of galaxies) {
			const colonySystems = new Set(colonies.system)
			for (const colony of sectorState.colonies)
				if (colony.provisional)
					expect(colonySystems.has(colony.systemId)).toBe(false)
			expect(
				sectorState.colonies.filter((colony) => !colony.provisional),
			).toHaveLength(colonies.system.length)
		}
	})
})
