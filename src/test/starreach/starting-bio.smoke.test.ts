import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { BIO_SHIPS } from "@/model/starreach/bio-ships"
import { BIO_SET } from "@/model/starreach/bio-ships/set"
import { DESIGNER } from "@/model/starreach/designs"
import { FLAGS } from "@/model/starreach/flags"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { TABLES } from "@/model/starreach/tables"
import type { GameState } from "@/model/starreach/state/types"
import { REGISTRY } from "@/model/starreach/tick/registry"

let base: GameState

function regular(state: GameState): number {
	return [...state.species.keys()].find((empire) => ACTOR_ROSTER.kindOf({ state, empire }) === "regular")!
}

function start({ bio, origin, civics }: { bio: boolean; origin: string; civics: string[] }) {
	const state = structuredClone(base)
	const empire = regular(state)
	if (bio) FLAGS.raise({ state, empire, flag: BIO_SET.FLAG })
	else delete state.flags[empire]![BIO_SET.FLAG]
	state.empireTypes[empire]!.origin = origin
	state.governments[empire]!.civics = civics
	if (bio) state.techs[empire] = [...new Set([...state.techs[empire]!, "maulers", "weavers"])]
	DESIGNER.refresh({ state, empire })
	return { state, empire, ships: SHIPYARDS.startingShips({ state, empire }) }
}

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "starting-bio", shape: "spiral_2" })
}, 120000)

afterAll(() => {
	REGISTRY.install({ domains: [] })
})

describe("starting bio ships", () => {
	it("gives a progenitor hive one offspring ship in place of its third corvette or weaver (events/game_start.txt:1526-1600)", () => {
		const standard = start({ bio: false, origin: "progenitor-hive", civics: [] })
		expect(standard.ships.map((ship) => ship.kind)).toEqual(["corvette", "corvette", "corvette"])
		const [plain, offspring] = [standard.ships[0]!, standard.ships[2]!]
		const stats = (ship: typeof plain) => standard.state.designs[standard.empire]!.designs[ship.design]!.stats
		expect(stats(plain).offspring).toBe(false)
		expect(stats(offspring).offspring).toBe(true)
		const row = TABLES.bioShips().offspring.find((entry) => entry.hull === "corvette")!
		expect(row).toMatchObject({ hullMult: 0.5, armorMult: 0.5, shieldMult: 0.5, rangeMult: 0.25, upkeepMult: 2 })
		const mods = SHIPS.spec({ state: standard.state, empire: standard.empire, kind: "corvette", design: offspring.design })
		const ordinary = SHIPS.spec({ state: standard.state, empire: standard.empire, kind: "corvette", design: plain.design })
		expect(mods.max.hull / ordinary.max.hull).toBeGreaterThan(1.3)
		expect(stats(offspring).upkeepAlloys).toBeCloseTo(stats(plain).upkeepAlloys * 2)
		expect(stats(offspring).rangeMult).toBeCloseTo(stats(plain).rangeMult + 0.25)
		const bio = start({ bio: true, origin: "progenitor-hive", civics: [] })
		expect(bio.ships.map((ship) => ship.kind)).toEqual(["mauler-1", "mauler-1", "weaver-1"])
		expect(bio.state.designs[bio.empire]!.designs[bio.ships[2]!.design]!.stats.offspring).toBe(true)
		expect(bio.state.designs[bio.empire]!.designs[bio.ships[0]!.design]!.stats.offspring).toBe(false)
	})

	it("keeps an offspring weaver offspring when it grows", () => {
		const bio = start({ bio: true, origin: "progenitor-hive", civics: [] })
		const weaver = bio.ships[2]!
		bio.state.stockpiles[bio.empire]!.resources.alloys = 100000
		weaver.growth = 1e9
		const fleet = bio.state.fleets.fleets.find((entry) => entry.empire === bio.empire)!
		fleet.ships.push(weaver)
		for (const tech of ["weavers", "weaver-growth-1"]) if (!bio.state.techs[bio.empire]!.includes(tech)) bio.state.techs[bio.empire]!.push(tech)
		DESIGNER.refresh({ state: bio.state, empire: bio.empire })
		BIO_SHIPS.registration.monthlySteps[0]!({ state: bio.state })
		expect(weaver.kind).toBe("weaver-2")
		expect(bio.state.designs[bio.empire]!.designs[weaver.design]!.stats.offspring).toBe(true)
	})

	it("gives cordyceptic drones two reanimated organisms and a third, or an offspring ship", () => {
		const row = TABLES.bioShips().reanimated[0]!
		expect(row).toMatchObject({ id: "reanimated-small-space-organism", hp: 300, armorAdd: 100, evasionAdd: 65, navalSize: 5, upkeepFood: 2 })
		const plain = start({ bio: false, origin: "default", civics: ["hive-cordyceptic-drones"] })
		expect(plain.ships).toHaveLength(3)
		const reanimated = plain.ships.map((ship) => plain.state.designs[plain.empire]!.designs[ship.design]!.stats)
		expect(reanimated.every((stats) => stats.upkeepFood === 2 && stats.upkeepAlloys === 0 && stats.upkeepEnergy === 0 && !stats.offspring)).toBe(true)
		expect(plain.ships[0]!.max.hull).toBeGreaterThanOrEqual(300)
		const hive = start({ bio: false, origin: "progenitor-hive", civics: ["hive-cordyceptic-drones"] })
		expect(hive.ships.map((ship) => hive.state.designs[hive.empire]!.designs[ship.design]!.stats.offspring)).toEqual([false, false, true])
		const living = start({ bio: true, origin: "progenitor-hive", civics: ["hive-cordyceptic-drones"] })
		expect(living.ships[2]!.kind).toBe("weaver-1")
		expect(living.ships.map((ship) => living.state.designs[living.empire]!.designs[ship.design]!.stats.offspring)).toEqual([false, false, true])
		const stargazers = start({ bio: false, origin: "default", civics: ["hive-cordyceptic-drones", "hive-stargazers"] })
		expect(stargazers.ships).toHaveLength(3)
	})
})
