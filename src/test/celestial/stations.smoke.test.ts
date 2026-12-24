import { describe, expect, it } from "vitest"
import { GALAXY } from "@/model/celestial/galaxy"
import type { TechScale } from "@/model/celestial/galaxy/nations/types"
import { GALAXY_STATIONS } from "@/model/celestial/galaxy/stations"
import type { StationKind } from "@/model/celestial/galaxy/stations/types"
import { GALAXY_SYSTEMS } from "@/model/celestial/galaxy/systems"

const SCALES: TechScale[] = ["early-ftl", "established-ftl", "mature-ftl"]

const galaxies = SCALES.map(
	(techScale) =>
		GALAXY.spawn({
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
		}).galaxy,
)
type Spawned = (typeof galaxies)[number]

function systemsOf(galaxy: Spawned, kind: StationKind): number[] {
	const code = GALAXY_STATIONS.KINDS.indexOf(kind)
	return Array.from(galaxy.stations.system).filter(
		(_, station) => galaxy.stations.kind[station] === code,
	)
}

describe("galactic stations", () => {
	it("builds more stations as the tech scale rises", () => {
		for (const kind of ["mining", "fuel", "trade", "military"] as const) {
			const counts = galaxies.map((galaxy) => systemsOf(galaxy, kind).length)
			expect(counts[1]).toBeGreaterThan(counts[0]!)
			expect(counts[2]).toBeGreaterThan(counts[1]!)
		}
	})

	it("keeps independents and pirates in unclaimed space", () => {
		for (const galaxy of galaxies) {
			const free = new Set(
				["independent", "pirate"].flatMap((kind) =>
					systemsOf(galaxy, kind as StationKind),
				),
			)
			galaxy.stations.system.forEach((system, station) => {
				expect(galaxy.r_edge[system]).toBe(0)
				expect(galaxy.stations.nation[station]).toBe(
					galaxy.nationAssignment[system],
				)
				expect(galaxy.nationAssignment[system]! < 0).toBe(free.has(system))
			})
		}
		for (const galaxy of galaxies.slice(0, 2)) {
			expect(systemsOf(galaxy, "independent").length).toBeGreaterThan(0)
			expect(systemsOf(galaxy, "pirate").length).toBeGreaterThan(0)
		}
	})

	it("puts habitats only at capitals and trade hubs away from them", () => {
		for (const galaxy of galaxies) {
			const capitals = new Set(galaxy.nationSeeds)
			for (const system of systemsOf(galaxy, "habitat"))
				expect(capitals.has(system)).toBe(true)
			for (const system of systemsOf(galaxy, "trade"))
				expect(capitals.has(system)).toBe(false)
		}
	})

	it("anchors mines to belts and fuel stations to gas giants", () => {
		for (const galaxy of galaxies) {
			const capitals = new Set(galaxy.nationSeeds)
			galaxy.stations.system.forEach((systemIndex, station) => {
				const kind = GALAXY_STATIONS.KINDS[galaxy.stations.kind[station]!]!
				if (kind !== "mining" && kind !== "fuel") return
				const body = GALAXY_SYSTEMS.generate({
					galaxySeed: galaxy.seed,
					systemIndex,
					isCapital: capitals.has(systemIndex),
					packed: galaxy,
					skipNaming: true,
				}).stars[galaxy.stations.starIndex[station]!]!.bodies[
					galaxy.stations.bodyIndex[station]!
				]!
				if (kind === "mining")
					expect(body.belt!.resourceRating).toBeGreaterThanOrEqual(9)
				else expect(body.group).toBe("jovian")
			})
		}
	})
})
