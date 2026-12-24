import { describe, expect, it } from "vitest"
import { GALAXY } from "@/model/celestial/galaxy"
import type { TechScale } from "@/model/celestial/galaxy/nations/types"
import { GALAXY_POPULATION } from "@/model/celestial/galaxy/population"
import { GALAXY_STATIONS } from "@/model/celestial/galaxy/stations"
import { GALAXY_SYSTEMS } from "@/model/celestial/galaxy/systems"
import { PLANET } from "@/model/celestial/planet"
import { SOL_SYSTEM } from "@/model/celestial/system/sol-system"

const SCALES: TechScale[] = ["early-ftl", "established-ftl", "mature-ftl"]

const galaxies = SCALES.map(
	(techScale) =>
		GALAXY.spawn({
			size: 1000,
			seed: 3,
			techScale,
			radius: { min: 4000, max: 13000 },
			dimensions: { w: 52000, h: 52000 },
		}).galaxy,
)

describe("homeworld populations", () => {
	it("gives Earth its real population at today's tech level", () => {
		const [earth] = PLANET.applySystemSeismology({
			bodies: SOL_SYSTEM.solSystemBodies.filter((body) => body.isMainWorld),
			starAgeGyr: 4.6,
			starLuminositySol: 1,
			spectralClass: "G",
		})
		expect(
			GALAXY_POPULATION.ofWorld({
				diameterKm: earth!.diameterKm,
				landCoverage: earth!.landCoverage,
				habitability: earth!.habitability!.code,
				techLevel: 7.8,
			}),
		).toBeCloseTo(8.1e9, 0)
	})

	it("scales with land area and habitability", () => {
		const base = {
			diameterKm: 12_742,
			landCoverage: 0.3,
			habitability: 8,
			techLevel: 11,
		}
		const people = GALAXY_POPULATION.ofWorld
		expect(people({ ...base, landCoverage: 0.6 }) / people(base)).toBeCloseTo(2)
		expect(people({ ...base, habitability: 4 }) / people(base)).toBeCloseTo(0.5)
	})

	it("fills one entry per nation from the homeworld the system view shows", () => {
		for (const [index, galaxy] of galaxies.entries()) {
			expect(galaxy.colonyPopulation).toHaveLength(
				galaxy.colonies.system.length,
			)
			galaxy.nationSeeds.forEach((systemIndex, nationIndex) => {
				const world = GALAXY_SYSTEMS.generate({
					galaxySeed: galaxy.seed,
					systemIndex,
					nationIndex,
					isCapital: true,
					packed: galaxy,
					skipNaming: true,
				}).stars[0]!.bodies.find((body) => body.isMainWorld)!
				expect(galaxy.colonyPopulation[nationIndex]).toBeGreaterThan(0)
				expect(galaxy.colonyPopulation[nationIndex]).toBe(
					GALAXY_POPULATION.ofWorld({
						diameterKm: world.diameterKm,
						landCoverage: world.landCoverage,
						habitability: world.habitability!.code,
						techLevel: 10 + index,
					}),
				)
			})
		}
	})

	it("grows colonies from founders up to what the world can hold", () => {
		const grow = GALAXY_POPULATION.growColony
		const remote = { lanesFromCapital: 9, capacity: 5e9 }
		expect(grow({ ...remote, ageYears: 0 })).toBeCloseTo(40_000)
		expect(grow({ ...remote, ageYears: 200 }) / 1e6).toBeCloseTo(3.8, 0)
		const near = { lanesFromCapital: 2, capacity: 5e9 }
		expect(grow({ ...near, ageYears: 200 })).toBeGreaterThan(3e7)
		expect(grow({ ...near, ageYears: 5000 })).toBeCloseTo(5e9, 0)
		expect(grow({ ...near, capacity: 0, ageYears: 100 })).toBe(40_000)
	})

	it("sizes stations by their job", () => {
		for (const galaxy of galaxies)
			galaxy.stationPopulation.forEach((people, station) => {
				const kind = GALAXY_STATIONS.KINDS[galaxy.stations.kind[station]!]!
				const homeworld =
					galaxy.colonyPopulation[galaxy.stations.nation[station]!]!
				expect(people).toBeGreaterThanOrEqual(100)
				if (kind === "habitat")
					expect(people).toBeLessThanOrEqual(homeworld * 0.005)
				else expect(people).toBeLessThanOrEqual(1e7)
			})
	})
})
