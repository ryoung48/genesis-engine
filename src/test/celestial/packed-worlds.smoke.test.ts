import { describe, expect, it, vi } from "vitest"
import { GALAXY } from "@/model/celestial/galaxy"
import { GALAXY_SYSTEMS } from "@/model/celestial/galaxy/systems"
import type { GalaxySystem } from "@/model/celestial/galaxy/systems/types"
import { GALAXY_WORLDS } from "@/model/celestial/galaxy/worlds"
import type { WorldRowParams } from "@/model/celestial/galaxy/worlds/types"
import type { MoonBody } from "@/model/celestial/moons/types"
import type { SystemBody } from "@/model/celestial/system/types"
import { matchingBodyTargets } from "@/ui/wiki/system-filter/evaluate-system-filter"
import type { SystemFilterRoot } from "@/ui/wiki/system-filter/types"
import { WORLD_ENTRIES } from "@/ui/wiki/system-filter/world-entries"

const { codes } = GALAXY_WORLDS

const { galaxy } = GALAXY.spawn({
	size: 300,
	seed: 1,
	radius: { min: 4000, max: 13000 },
	dimensions: { w: 52000, h: 52000 },
	techScale: "established-ftl",
})
const systemIndices = Array.from(galaxy.r_edge.keys()).filter(
	(index) => !galaxy.r_edge[index],
)

function build(indices: number[]) {
	return GALAXY_WORLDS.build({
		galaxySeed: galaxy.seed,
		packed: galaxy,
		capitalSystemIndices: galaxy.nationSeeds,
		systemIndices: indices,
		onSystem: vi.fn(),
	})
}

function generate(systemIndex: number): GalaxySystem {
	return GALAXY_SYSTEMS.generate({
		galaxySeed: galaxy.seed,
		systemIndex,
		isCapital: galaxy.nationSeeds.includes(systemIndex),
		packed: galaxy,
		skipNaming: true,
	})
}

function level(code: number): number | undefined {
	return code === codes.absentLevel ? undefined : code
}

function unpackRow({ worlds, row }: WorldRowParams) {
	return {
		classification: codes.classification.decode(worlds.classification[row]!),
		group: codes.group.decode(worlds.group[row]!),
		zone: codes.zone.decode(worlds.zone[row]!),
		composition: codes.composition.decode(worlds.composition[row]!),
		orbitRange: codes.orbitRange.decode(worlds.orbitRange[row]!),
		sizeClass: level(worlds.sizeClass[row]!),
		tideLockType: codes.tideLockType.decode(worlds.tideLockType[row]!),
		tideLockStatus: codes.tideLockStatus.decode(worlds.tideLockStatus[row]!),
		atmosphereCode: level(worlds.atmosphereCode[row]!),
		hydrosphereCode: level(worlds.hydrosphereCode[row]!),
		biosphereCode: level(worlds.biosphereCode[row]!),
		habitabilityCode: level(worlds.habitabilityCode[row]!),
		resourceRating: level(worlds.resourceRating[row]!),
		breathable: GALAXY_WORLDS.hasFlag({ worlds, row, flag: "breathable" }),
		diameterKm: worlds.diameterKm[row],
		landCoverage: worlds.landCoverage[row],
		eccentricity: worlds.eccentricity[row],
		axialTiltDeg: worlds.axialTiltDeg[row],
		siderealDayHours: worlds.siderealDayHours[row],
		temperatureMeanK: worlds.temperatureMeanK[row],
	}
}

function describeBody(body: SystemBody | MoonBody) {
	return {
		classification: body.classification,
		group: body.group,
		zone: body.zone,
		composition: body.density?.description,
		orbitRange: "orbitRange" in body ? body.orbitRange : undefined,
		sizeClass: body.sizeClass,
		tideLockType: body.tideLock?.type,
		tideLockStatus: body.tideLockStatus,
		atmosphereCode: body.atmosphere?.code,
		hydrosphereCode: body.hydrosphere?.code,
		biosphereCode: body.biosphere?.code,
		habitabilityCode: body.habitability?.code,
		resourceRating: "belt" in body ? body.belt?.resourceRating : undefined,
		breathable: body.atmosphere?.breathable ?? false,
		diameterKm: body.diameterKm,
		landCoverage: body.landCoverage,
		eccentricity: body.eccentricity,
		axialTiltDeg: body.axialTiltDeg,
		siderealDayHours: body.siderealDayHours,
		temperatureMeanK: body.temperatureEstimate?.mean ?? Number.NaN,
	}
}

describe("packed galaxy worlds", () => {
	const worlds = build(systemIndices)

	it("stores every planet and moon exactly as the system generator made it", () => {
		let row = 0
		for (const systemIndex of systemIndices) {
			expect(GALAXY_WORLDS.systemRange({ worlds, systemIndex }).start).toBe(row)
			for (const star of generate(systemIndex).stars) {
				const range = GALAXY_WORLDS.starRange({
					worlds,
					systemIndex,
					starIndex: star.index,
				})
				expect(range.start).toBe(row)
				star.bodies.forEach((body, position) => {
					const planetRow = row++
					expect(unpackRow({ worlds, row: planetRow })).toEqual(
						describeBody(body),
					)
					expect(worlds.parent[planetRow]).toBe(-1)
					expect(worlds.position[planetRow]).toBe(position)
					expect(
						GALAXY_WORLDS.hasFlag({
							worlds,
							row: planetRow,
							flag: "mainWorld",
						}),
					).toBe(body.isMainWorld)
					expect(GALAXY_WORLDS.moonCount({ worlds, row: planetRow })).toBe(
						body.moons.length,
					)
					body.moons.forEach((moon, moonPosition) => {
						expect(unpackRow({ worlds, row })).toEqual(describeBody(moon))
						expect(worlds.parent[row]).toBe(planetRow)
						expect(worlds.position[row]).toBe(moonPosition)
						row++
					})
				})
				expect(range.end).toBe(row)
			}
		}
		expect(worlds.count).toBe(row)
		expect(worlds.parent.length).toBe(row)
	})

	it("builds the same rows for a subset and leaves other systems empty", () => {
		const subset = systemIndices.filter((_, order) => order % 3 === 1)
		const partial = build(subset)
		for (const systemIndex of systemIndices) {
			const expected = subset.includes(systemIndex)
				? GALAXY_WORLDS.systemCount({ worlds, systemIndex })
				: 0
			expect(GALAXY_WORLDS.systemCount({ worlds: partial, systemIndex })).toBe(
				expected,
			)
			const from = GALAXY_WORLDS.systemRange({ worlds, systemIndex }).start
			const to = GALAXY_WORLDS.systemRange({
				worlds: partial,
				systemIndex,
			}).start
			for (let offset = 0; offset < expected; offset++) {
				expect(unpackRow({ worlds: partial, row: to + offset })).toEqual(
					unpackRow({ worlds, row: from + offset }),
				)
			}
		}
	})

	it("points filter matches at the generated body they came from", () => {
		const node: SystemFilterRoot = {
			kind: "group",
			id: "root",
			operator: "and",
			nodes: [
				{
					kind: "condition",
					id: "class",
					field: "bodyClassification",
					comparison: "is",
					value: "snowball",
				},
			],
		}
		let matches = 0
		for (const entry of WORLD_ENTRIES.build(worlds)) {
			const targets = [...matchingBodyTargets({ node, worlds, entry })]
			if (targets.length === 0) continue
			const { stars } = generate(entry.systemIndex)
			for (const target of targets) {
				const planet = stars[target.starIndex]!.bodies[target.bodyIdx]!
				const body =
					target.kind === "moon" ? planet.moons[target.moonIdx]! : planet
				expect(body.classification).toBe("snowball")
				matches++
			}
		}
		expect(matches).toBeGreaterThan(0)
	})
})
