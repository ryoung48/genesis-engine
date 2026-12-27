import { afterEach, describe, expect, it, vi } from "vitest"
import { GALAXY } from "@/model/celestial/galaxy"
import { GALAXY_SYSTEMS } from "@/model/celestial/galaxy/systems"
import { PLANET } from "@/model/celestial/planet"
import { SYSTEM_GENERATION } from "@/model/celestial/system/generation"
import type { MainWorldMode } from "@/model/celestial/system/generation/types"
import { SOL_SYSTEM } from "@/model/celestial/system/sol-system"
import type { SystemBody } from "@/model/celestial/system/types"
import { GENERATION_SESSION_STORAGE_KEY } from "@/ui/genesis/generation/defaults"
import { loadGenerationSessionSnapshotSync } from "@/ui/genesis/generation/session-persistence"
import { TECTONIC_TYPES } from "@/ui/wiki/stats/orbit/tectonic-types"

function system({
	seed,
	mainWorldMode,
}: {
	seed: number
	mainWorldMode: MainWorldMode
}): SystemBody[] {
	return SYSTEM_GENERATION.generateSystemBodies({
		seed,
		mainWorldMode,
		exactHZC: true,
		starAgeGyrOverride: [0.3, 1, 2.5, 4.5, 8][seed % 5]!,
	})
}

function everyBody(orbits: SystemBody[]) {
	return orbits.flatMap((body) => [body, ...body.moons])
}

const galaxy = GALAXY.spawn({
	size: 2000,
	seed: 1,
	techScale: "mature-ftl",
	radius: { min: 4000, max: 13000 },
	dimensions: { w: 52000, h: 52000 },
	eccentricityInner: 0.85,
	eccentricityOuter: 0.95,
	angleWindPerUnit: 0.0004,
	pertN: 2,
	pertAmp: 40,
}).galaxy

function galaxyBodies({
	systemIndex,
	isCapital,
}: {
	systemIndex: number
	isCapital: boolean
}): SystemBody[] {
	return GALAXY_SYSTEMS.generate({
		galaxySeed: galaxy.seed,
		systemIndex,
		isCapital,
		skipNaming: true,
		packed: galaxy,
	}).stars.flatMap((star) => star.bodies)
}

describe("tectonic types", () => {
	afterEach(() => vi.unstubAllGlobals())

	it("keeps every Earth clone and homeworld mature", () => {
		for (const mainWorldMode of [
			"earth-clone",
			"moon-system",
			"temperate-native",
		] as const)
			for (let seed = 1; seed <= 60; seed++) {
				const main = system({ seed, mainWorldMode }).filter(
					(body) => body.isMainWorld,
				)
				expect(main.map((body) => body.tectonicType)).toEqual(["mature"])
			}
		for (const systemIndex of galaxy.nationSeeds) {
			const main = galaxyBodies({ systemIndex, isCapital: true }).filter(
				(body) => body.isMainWorld,
			)
			expect(main.map((body) => body.tectonicType)).toEqual(["mature"])
		}
	})

	it("reads the solar system the way the source does", () => {
		const types = Object.fromEntries(
			everyBody(SOL_SYSTEM.solDefaultSolarSystem.orbits).map((body) => [
				body.name,
				body.tectonicType,
			]),
		)
		expect(types).toMatchObject({
			Earth: "mature",
			Io: "heatPipe",
			Europa: "squishyLid",
			Mars: "stagnantLid",
			Mercury: "stagnantLid",
			Luna: "stagnantLid",
			Jupiter: undefined,
		})
		expect(["dripPlume", "squishyLid", "episodicLid"]).toContain(types.Venus)
	})

	it("gives a type to every body with solid ground, and reaches all twelve", () => {
		const capitals = new Set(galaxy.nationSeeds)
		const seen = new Set<string>()
		for (let systemIndex = 0; systemIndex < 900; systemIndex++) {
			if (galaxy.r_edge[systemIndex] !== 0 || capitals.has(systemIndex))
				continue
			for (const body of everyBody(
				galaxyBodies({ systemIndex, isCapital: false }),
			)) {
				const solid = body.group === "dwarf" || body.group === "terrestrial"
				expect(body.tectonicType !== undefined).toBe(solid)
				if (body.tectonicType) seen.add(body.tectonicType)
				if (solid && body.seismology?.regime === "dead")
					expect(body.tectonicType).toBe("stagnantLid")
			}
		}
		expect([...seen].sort()).toEqual([...TECTONIC_TYPES].sort())
	})

	it("repeats for a seed, and keeps a chosen type when the planet is edited", () => {
		const input = { seed: 12, mainWorldMode: "earth-clone" } as const
		const orbits = system(input)
		expect(system(input)).toEqual(orbits)
		const edited = PLANET.applySystemSeismology({
			bodies: orbits.map((body) => ({
				...body,
				diameterKm: body.diameterKm * 1.1,
				tectonicType: body.isMainWorld ? "heatPipe" : body.tectonicType,
			})),
			starAgeGyr: 2.5,
			starLuminositySol: 1,
			spectralClass: "G",
		})
		for (const [index, body] of edited.entries())
			expect(body.tectonicType).toBe(
				body.isMainWorld ? "heatPipe" : orbits[index]!.tectonicType,
			)
	})

	it("loads a session saved before bodies had a type, with a mature main world", () => {
		for (const mainWorldMode of ["earth-clone", "gas-giant-moon"] as const) {
			const session: Record<string, unknown> = {
				version: 5,
				snapshot: {
					solarSystem: {
						star: { class: "G", subtype: 2, seed: "000008", ageGyr: 4.5 },
						orbits: system({ seed: 8, mainWorldMode }),
					},
					solarSystemViewActive: false,
					currentFocus: null,
					generationPanelOpen: true,
					mainWorldMode,
					worldAge: "heatPipe",
				},
			}
			const stored = JSON.stringify(session, (key, value) =>
				key === "tectonicType" ? undefined : value,
			)
			vi.stubGlobal("window", {
				localStorage: {
					getItem: (key: string) =>
						key === GENERATION_SESSION_STORAGE_KEY ? stored : null,
				},
			})
			const loaded = everyBody(
				loadGenerationSessionSnapshotSync()!.solarSystem.orbits,
			)
			expect(
				loaded
					.filter((body) => body.isMainWorld)
					.map((body) => body.tectonicType),
			).toEqual(["mature"])
			for (const body of loaded)
				if (body.group === "dwarf") expect(body.tectonicType).toBeDefined()
		}
	})
})
