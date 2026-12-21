import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, afterEach, describe, expect, it } from "vitest"
import { ARMIES } from "@/model/starreach/armies"
import { BOMBARDMENT } from "@/model/starreach/armies/bombardment"
import { GROUND_COMBAT } from "@/model/starreach/armies/ground-combat"
import { ROSTER } from "@/model/starreach/armies/roster"
import { COLONY } from "@/model/starreach/colonies"
import { COMBAT } from "@/model/starreach/combat"
import { COMMANDS } from "@/model/starreach/commands"
import { ECONOMY } from "@/model/starreach/economy"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierSource } from "@/model/starreach/modifiers/types"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { OCCUPATION } from "@/model/starreach/territory/occupation"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { quietGame, restore, spawnShips, unlockHulls } from "@/test/starreach/fleets-fixture"

const SEED = "armies-1"
const ATTACKER = 0
const DEFENDER = 1
const ROLLS = 10000
const ROLL_TOLERANCE = 0.02
const BATTLE_TRIALS = 40
const BATTLE_LIMIT_DAYS = 400
const CONSTANTS = TABLES.armies().constants[0]
const ASSAULT = TABLES.armies().armyTypes.find((row) => row.id === "assault")!
const STATS: Record<string, unknown> = {}

type Arena = {
	state: GameState
	colony: number
	system: number
}

function arena(sources: ModifierSource[] = []): Arena {
	const state = quietGame({ seed: SEED, sources })
	for (const leader of state.leaders[ATTACKER]!.roster) leader.traits = []
	unlockHulls({ state, empire: ATTACKER })
	COMBAT.setHostile({ state, a: ATTACKER, b: DEFENDER, hostile: true })
	state.fleets.fleets = []
	const colony = state.colonies.find((entry) => entry.empire === DEFENDER)!
	for (const outpost of state.territory.outposts) {
		if (outpost.system === colony.system) outpost.hp = 0
	}
	OCCUPATION.set({ state, system: colony.system, occupier: ATTACKER })
	return { state, colony: colony.id, system: colony.system }
}

function landingForce({ state, system, count }: { state: GameState; system: number; count: number }): number {
	const ships = Array.from({ length: count }, () => SHIPS.create({ state, empire: ATTACKER, kind: "transport", design: SHIPS.NO_DESIGN }))
	const fleet = FLEETS.spawn({ state, empire: ATTACKER, system, role: "transport", ships })
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: ATTACKER } })
	for (const ship of ships) {
		ROSTER.create({ state, empire: ATTACKER, kind: "assault", place: "transport", colony: ROSTER.NO_COLONY, ship: ship.id, landingLeft: 0, mods })
	}
	return fleet.id
}

function invade({ state, fleet, colony }: { state: GameState; fleet: number; colony: number }): ReturnType<typeof COMMANDS.apply> {
	return COMMANDS.apply({ state, command: { kind: "invade", empire: ATTACKER, fleet, colony } })
}

function advance({ state, days }: { state: GameState; days: number }): void {
	for (let i = 0; i < days; i++) ARMIES.day({ state })
}

function garrison({ state, colony }: { state: GameState; colony: number }) {
	return state.armies.armies.filter((army) => army.colony === colony && army.kind === "defense" && army.place === "garrison")
}

describe("starreach armies", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("seeds defense armies equal to the capital tier's plus filled soldier jobs plus the modifier", () => {
		const { state, colony } = arena()
		for (const [tier, expected] of [[0, 0], [1, 4], [2, 8], [3, 16]] as const) {
			state.colonies[colony]!.capitalTier = tier
			expect(ARMIES.defenseTarget({ state, colony })).toBe(expected)
			ARMIES.month({ state })
			expect(garrison({ state, colony })).toHaveLength(expected)
		}
		state.colonies[colony]!.report.filled.soldier = 250
		expect(ARMIES.defenseTarget({ state, colony })).toBe(18)
		ARMIES.month({ state })
		expect(garrison({ state, colony })).toHaveLength(18)
		state.colonies[colony]!.capitalTier = 1
		state.colonies[colony]!.report.filled.soldier = 0
		ARMIES.month({ state })
		expect(garrison({ state, colony })).toHaveLength(4)
		const defender = garrison({ state, colony })[0]!
		const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: DEFENDER } })
		expect(defender.health).toBeCloseTo(CONSTANTS.baseHealth * 1.25, 9)
		expect(defender.morale).toBeCloseTo(CONSTANTS.baseMorale * 1.25, 9)
		expect(ROSTER.maxHealth({ kind: "defense", mods })).toBeCloseTo(250, 9)
		const homeArmies = state.armies.armies.filter((army) => army.kind === "defense")
		expect(homeArmies.length).toBeGreaterThan(0)
	})

	it("adds the defense-armies modifier to the target", () => {
		const bonus: ModifierSource = ({ scope }) => (scope.kind === "empire" && scope.empire === DEFENDER ? { "defense-armies": 3 } : {})
		const { state, colony } = arena([bonus])
		expect(ARMIES.defenseTarget({ state, colony })).toBe(7)
	})

	it("heals damaged armies 20 % of max health and all morale a month, except while fighting", () => {
		const { state, colony } = arena()
		const defender = garrison({ state, colony })[0]!
		const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: DEFENDER } })
		const top = ROSTER.maxHealth({ kind: "defense", mods })
		defender.health = top * 0.3
		defender.morale = 0
		ARMIES.month({ state })
		expect(defender.health).toBeCloseTo(top * 0.5, 9)
		expect(defender.morale).toBeCloseTo(ROSTER.maxMorale({ kind: "defense", mods }), 9)
		ARMIES.month({ state })
		ARMIES.month({ state })
		ARMIES.month({ state })
		expect(defender.health).toBeCloseTo(top, 9)
	})

	it("recruits an assault army for 100 minerals in 90 days with 1 energy a month upkeep, behind the tech", () => {
		const { state } = arena()
		const home = state.colonies.find((entry) => entry.empire === ATTACKER)!
		const stock = state.stockpiles[ATTACKER]!
		stock.resources.minerals = 1000
		const command = { kind: "build-army", empire: ATTACKER, colony: home.id, army: "assault" } as const
		const techs = [...state.techs[ATTACKER]!]
		state.techs[ATTACKER] = techs.filter((tech) => !ASSAULT.prerequisites.includes(tech))
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "missing-tech" })
		state.techs[ATTACKER] = techs
		expect(ASSAULT.prerequisites.every((tech) => techs.includes(tech))).toBe(true)
		expect(COMMANDS.apply({ state, command })).toEqual({ accepted: true })
		expect(stock.resources.minerals).toBe(900)
		expect(ARMIES.costOf({ state, empire: ATTACKER, army: "assault" })).toEqual({ minerals: 100, upkeepEnergy: 1 })
		advance({ state, days: 89 })
		expect(state.armies.armies.filter((army) => army.kind === "assault")).toHaveLength(0)
		advance({ state, days: 1 })
		const [army] = state.armies.armies.filter((entry) => entry.kind === "assault")
		expect(army).toMatchObject({ empire: ATTACKER, place: "transport" })
		const fleet = state.fleets.fleets.find((entry) => entry.role === "transport")!
		expect(fleet).toMatchObject({ empire: ATTACKER, system: home.system })
		expect(ARMIES.carried({ state, fleet: fleet.id })).toHaveLength(1)
		expect(stock.armyUpkeep.energy).toBe(1)
		stock.resources.minerals = 50
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "unaffordable" })
	})

	it("charges one energy a month per assault army through the economy", () => {
		const { state } = arena()
		const baseline = restore(state)
		const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: ATTACKER } })
		ROSTER.create({ state, empire: ATTACKER, kind: "assault", place: "landed", colony: 0, ship: ROSTER.NO_SHIP, landingLeft: 0, mods })
		ECONOMY.month({ state })
		ECONOMY.month({ state: baseline })
		expect(baseline.stockpiles[ATTACKER]!.net.energy - state.stockpiles[ATTACKER]!.net.energy).toBeCloseTo(1, 9)
	})

	it("destroys an army fleet that ends a day alone with hostile warships, and spares one with an escort", () => {
		const { state, system } = arena()
		const doomed = landingForce({ state, system, count: 2 })
		spawnShips({ state, empire: DEFENDER, system, kind: "corvette", count: 1 })
		ARMIES.day({ state })
		expect(FLEETS.find({ state, id: doomed })).toBeUndefined()
		expect(state.armies.armies.filter((army) => army.kind === "assault")).toHaveLength(0)
		expect(state.armies.ledger[ATTACKER]!.assaultLost).toBe(2)
		const escorted = landingForce({ state, system, count: 1 })
		spawnShips({ state, empire: ATTACKER, system, kind: "corvette", count: 1 })
		ARMIES.day({ state })
		expect(FLEETS.find({ state, id: escorted })).toBeDefined()
	})

	it("rejects invading without holding the system, in peace, from the wrong place, empty-handed or with hostile warships present", () => {
		const { state, colony, system } = arena()
		const fleet = landingForce({ state, system, count: 2 })
		const command = { kind: "invade", empire: ATTACKER, fleet, colony } as const
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: true })
		for (const outpost of state.territory.outposts) if (outpost.system === system) outpost.hp = 5000
		OCCUPATION.clear({ state, system })
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "system-not-controlled" })
		for (const outpost of state.territory.outposts) if (outpost.system === system) outpost.hp = 0
		OCCUPATION.set({ state, system, occupier: ATTACKER })
		spawnShips({ state, empire: DEFENDER, system, kind: "corvette", count: 1 })
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "hostile-ships" })
		state.fleets.fleets = state.fleets.fleets.filter((entry) => entry.empire !== DEFENDER)
		COMBAT.setHostile({ state, a: ATTACKER, b: DEFENDER, hostile: false })
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "not-at-war" })
		COMBAT.setHostile({ state, a: ATTACKER, b: DEFENDER, hostile: true })
		const bystander = state.colonies.find((entry) => entry.empire === 2)!
		const neutral = landingForce({ state, system: bystander.system, count: 1 })
		expect(COMMANDS.validate({ state, command: { ...command, fleet: neutral, colony: bystander.id } })).toEqual({ accepted: false, reason: "not-at-war" })
		const stray = state.colonies.find((entry) => entry.empire === ATTACKER)!
		const elsewhere = landingForce({ state, system: stray.system, count: 1 })
		expect(COMMANDS.validate({ state, command: { ...command, fleet: elsewhere } })).toEqual({ accepted: false, reason: "wrong-system" })
		const empty = FLEETS.spawn({ state, empire: ATTACKER, system, role: "transport", ships: [SHIPS.create({ state, empire: ATTACKER, kind: "transport", design: SHIPS.NO_DESIGN })] })
		expect(COMMANDS.validate({ state, command: { ...command, fleet: empty.id } })).toEqual({ accepted: false, reason: "no-armies" })
		const warship = spawnShips({ state, empire: ATTACKER, system, kind: "corvette", count: 1 })
		expect(COMMANDS.validate({ state, command: { ...command, fleet: warship.id } })).toEqual({ accepted: false, reason: "not-transport" })
		expect(COMMANDS.validate({ state, command: { ...command, empire: DEFENDER } })).toEqual({ accepted: false, reason: "not-owner" })
	})

	it("lands after 10 days and occupies an undefended colony at once", () => {
		const { state, colony, system } = arena()
		ROSTER.destroy({ state, armies: garrison({ state, colony }) })
		const fleet = landingForce({ state, system, count: 1 })
		expect(invade({ state, fleet, colony })).toEqual({ accepted: true })
		expect(FLEETS.find({ state, id: fleet })).toBeUndefined()
		const [army] = state.armies.armies.filter((entry) => entry.empire === ATTACKER && entry.kind === "assault")
		expect(army).toMatchObject({ place: "landing", colony, landingLeft: CONSTANTS.landingTimeDays })
		advance({ state, days: CONSTANTS.landingTimeDays - 1 })
		expect(army!.place).toBe("landing")
		expect(state.colonies[colony]!.occupier).toBe(COLONY.NO_OCCUPIER)
		advance({ state, days: 1 })
		expect(army!.place).toBe("landed")
		expect(state.colonies[colony]!.occupier).toBe(ATTACKER)
		expect(ARMIES.occupations({ state })).toEqual([
			{ colony, owner: DEFENDER, occupier: ATTACKER, system, pops: COLONY.totalPops({ groups: state.colonies[colony]!.groups }) },
		])
		ARMIES.month({ state })
		expect(garrison({ state, colony })).toHaveLength(0)
	})

	it("matches the DP19.3 mean daily damage for both kinds, with the morale factors at their thresholds", () => {
		const { state } = arena()
		const rng = STATE.rng({ state })
		const mods = {}
		const rows: Record<string, { expected: number; observed: number }> = {}
		for (const kind of ["defense", "assault"] as const) {
			for (const [label, morale] of [["full", 1], ["low", 0.49], ["broken", 0]] as const) {
				const army = ROSTER.create({ state, empire: ATTACKER, kind, place: "landed", colony: 0, ship: ROSTER.NO_SHIP, landingLeft: 0, mods })
				army.morale = ROSTER.maxMorale({ kind, mods }) * morale
				const factor = label === "full" ? 1 : label === "low" ? CONSTANTS.lowMoraleEffect : CONSTANTS.brokenMoraleEffect
				const row = TABLES.armies().armyTypes.find((entry) => entry.id === kind)!
				const expected = ((CONSTANTS.baseDamageMin + CONSTANTS.baseDamageMax) / 2) * row.damage * factor
				let total = 0
				for (let i = 0; i < ROLLS; i++) total += GROUND_COMBAT.roll({ army, mods, rng })
				expect(GROUND_COMBAT.expected({ army, mods })).toBeCloseTo(expected, 9)
				expect(Math.abs(total / ROLLS / expected - 1)).toBeLessThan(ROLL_TOLERANCE)
				rows[`${kind}-${label}`] = { expected, observed: total / ROLLS }
			}
		}
		STATS.meanDailyDamage = rows
	})

	it("applies army-damage and army-health modifiers, with the defense bonus only for defense armies", () => {
		const source: ModifierSource = ({ scope }) => (scope.kind === "empire" && scope.empire === ATTACKER ? { "army-damage": 0.2, "army-damage:defense": 0.5, "army-health": 0.1 } : {})
		const { state } = arena()
		const own = MODIFIERS.of({ state, scope: { kind: "empire", empire: ATTACKER } })["army-damage:defense"] ?? 0
		const mods = MODIFIERS.of({ state: arena([source]).state, scope: { kind: "empire", empire: ATTACKER } })
		expect(ROSTER.maxHealth({ kind: "assault", mods })).toBeCloseTo(220, 9)
		expect(ROSTER.damageMult({ kind: "assault", mods })).toBeCloseTo(1.2, 9)
		expect(ROSTER.damageMult({ kind: "defense", mods })).toBeCloseTo(1.5 * (1.7 + own), 9)
		expect(ARMIES.power({ state, armies: [] })).toBe(0)
	})

	it("beats 4 defense armies with 8 assault armies and records the outcome", () => {
		const base = arena()
		const buffer = STATE.serialize(base.state)
		const results: { won: boolean; days: number; lost: number; defendersLost: number }[] = []
		for (let trial = 0; trial < BATTLE_TRIALS; trial++) {
			const state = STATE.deserialize(buffer.slice(0))
			state.rng[0] = 1000 + trial * 7919
			const fleet = landingForce({ state, system: base.system, count: 8 })
			expect(invade({ state, fleet, colony: base.colony })).toEqual({ accepted: true })
			let days = 0
			while (days < BATTLE_LIMIT_DAYS) {
				ARMIES.day({ state })
				days += 1
				if (state.colonies[base.colony]!.occupier !== COLONY.NO_OCCUPIER) break
			}
			const survivors = state.armies.armies.filter((army) => army.empire === ATTACKER && army.kind === "assault").length
			results.push({
				won: state.colonies[base.colony]!.occupier === ATTACKER,
				days: days - CONSTANTS.landingTimeDays,
				lost: 8 - survivors,
				defendersLost: state.armies.ledger[DEFENDER]!.defenseLost,
			})
		}
		const wins = results.filter((entry) => entry.won)
		expect(wins.length / BATTLE_TRIALS).toBeGreaterThan(0.9)
		const mean = (pick: (entry: (typeof results)[number]) => number) => wins.reduce((sum, entry) => sum + pick(entry), 0) / Math.max(1, wins.length)
		STATS.eightAgainstFour = {
			trials: BATTLE_TRIALS,
			winRate: wins.length / BATTLE_TRIALS,
			meanCombatDays: mean((entry) => entry.days),
			meanAssaultLost: mean((entry) => entry.lost),
			meanDefenseLost: mean((entry) => entry.defendersLost),
		}
	})

	it("loses a single assault army against a defended colony and leaves the colony unoccupied", () => {
		const { state, colony, system } = arena()
		const fleet = landingForce({ state, system, count: 1 })
		invade({ state, fleet, colony })
		advance({ state, days: BATTLE_LIMIT_DAYS })
		expect(state.colonies[colony]!.occupier).toBe(COLONY.NO_OCCUPIER)
		expect(state.armies.ledger[ATTACKER]!.assaultLost).toBe(1)
		expect(state.stockpiles[ATTACKER]!.armyUpkeep.energy).toBe(0)
	})

	it("limits each side to the planet's combat width and rotates reserves in as the front dies", () => {
		const { state, colony, system } = arena()
		const body = state.colonies[colony]!.body
		const sizes: Record<string, number> = {}
		for (const [planetSize, expected] of [[0, 5], [5, 6], [16, 8], [20, 9]] as const) {
			state.worlds.bodies.size[body] = planetSize
			sizes[planetSize] = GROUND_COMBAT.width({ state, colony })
			expect(sizes[planetSize]).toBe(expected)
		}
		expect(CONSTANTS.planetCombatWidthMinimum).toBe(2)
		state.worlds.bodies.size[body] = 5
		const fleet = landingForce({ state, system, count: 12 })
		invade({ state, fleet, colony })
		advance({ state, days: CONSTANTS.landingTimeDays })
		const attackers = state.armies.armies.filter((army) => army.empire === ATTACKER && army.kind === "assault").sort((a, b) => a.id - b.id)
		expect(attackers).toHaveLength(12)
		const untouched = attackers.slice(6).filter((army) => army.health === ROSTER.maxHealth({ kind: "assault", mods: ROSTER.mods({ state, empire: ATTACKER, cache: new Map() }) }))
		expect(untouched).toHaveLength(6)
		STATS.combatWidth = { width: sizes }
	})

	it("loses more assault armies on a small planet, where the width concentrates the defenders' fire", () => {
		const base = arena()
		base.state.worlds.bodies.size[base.state.colonies[base.colony]!.body] = 5
		const buffer = STATE.serialize(base.state)
		let lost = 0
		let wins = 0
		for (let trial = 0; trial < BATTLE_TRIALS; trial++) {
			const state = STATE.deserialize(buffer.slice(0))
			state.rng[0] = 5000 + trial * 7919
			const fleet = landingForce({ state, system: base.system, count: 8 })
			invade({ state, fleet, colony: base.colony })
			for (let days = 0; days < BATTLE_LIMIT_DAYS && state.colonies[base.colony]!.occupier === COLONY.NO_OCCUPIER; days++) ARMIES.day({ state })
			if (state.colonies[base.colony]!.occupier === ATTACKER) wins += 1
			lost += state.armies.ledger[ATTACKER]!.assaultLost
		}
		STATS.eightAgainstFourSize5 = { trials: BATTLE_TRIALS, winRate: wins / BATTLE_TRIALS, meanAssaultLost: lost / BATTLE_TRIALS }
		expect(wins / BATTLE_TRIALS).toBeGreaterThan(0.9)
	})

	it("lets the owner invade an occupied colony back and release re-embarks landed armies", () => {
		const { state, colony, system } = arena()
		ROSTER.destroy({ state, armies: garrison({ state, colony }) })
		const fleet = landingForce({ state, system, count: 2 })
		invade({ state, fleet, colony })
		advance({ state, days: CONSTANTS.landingTimeDays })
		expect(state.colonies[colony]!.occupier).toBe(ATTACKER)
		const owner = landingForceOf({ state, empire: DEFENDER, system, count: 2 })
		expect(COMMANDS.validate({ state, command: { kind: "invade", empire: DEFENDER, fleet: owner, colony } })).toEqual({ accepted: true })
		ARMIES.release({ state, colony })
		expect(state.colonies[colony]!.occupier).toBe(COLONY.NO_OCCUPIER)
		const reembarked = state.fleets.fleets.find((entry) => entry.empire === ATTACKER && entry.role === "transport")!
		expect(ARMIES.carried({ state, fleet: reembarked.id })).toHaveLength(2)
		expect(ARMIES.occupations({ state })).toEqual([])
	})

	it("zeroes an occupied colony's output for its owner", () => {
		const { state, colony } = arena()
		const baseline = restore(state)
		state.colonies[colony]!.occupier = ATTACKER
		ECONOMY.month({ state })
		ECONOMY.month({ state: baseline })
		const occupied = state.stockpiles[DEFENDER]!.net
		const free = baseline.stockpiles[DEFENDER]!.net
		expect(occupied.physics).toBeLessThan(free.physics)
		expect(occupied.energy).toBeLessThan(free.energy)
	})

	it("computes army power as 0.25 x (max health x mean damage)^0.65", () => {
		const { state, colony } = arena()
		const armies = garrison({ state, colony })
		const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: DEFENDER } })
		const one = CONSTANTS.armyMilitaryPowerScale * (ROSTER.maxHealth({ kind: "defense", mods }) * ROSTER.meanDamage({ kind: "defense", mods })) ** CONSTANTS.armyMilitaryPowerExponent
		expect(ARMIES.power({ state, armies })).toBeCloseTo(one * armies.length, 9)
	})
})

function landingForceOf({ state, empire, system, count }: { state: GameState; empire: number; system: number; count: number }): number {
	const ships = Array.from({ length: count }, () => SHIPS.create({ state, empire, kind: "transport", design: SHIPS.NO_DESIGN }))
	const fleet = FLEETS.spawn({ state, empire, system, role: "transport", ships })
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	for (const ship of ships) ROSTER.create({ state, empire, kind: "assault", place: "transport", colony: ROSTER.NO_COLONY, ship: ship.id, landingLeft: 0, mods })
	return fleet.id
}

describe("starreach bombardment", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	function siege(): Arena & { power: number; design: number } {
		const setup = arena()
		const fleet = spawnShips({ state: setup.state, empire: ATTACKER, system: setup.system, kind: "corvette", count: 10 })
		return { ...setup, design: fleet.ships[0]!.design, power: BOMBARDMENT.power({ state: setup.state, fleet }) }
	}

	function size(setup: Arena): number {
		return setup.state.worlds.bodies.size[setup.state.colonies[setup.colony]!.body]!
	}

	it("gives each ship the military power of its design: (0.5 hull + armor + shield) x damage a day, ^0.65 x 0.25", () => {
		const { state, power, design } = siege()
		const { stats } = state.designs[ATTACKER]!.designs[design]!
		const one = ((stats.hull * 0.5 + stats.armor + stats.shield) * stats.damagePerTick * 10) ** CONSTANTS.militaryPowerExponent * CONSTANTS.militaryPowerScale
		expect(power).toBeCloseTo(10 * one, 6)
		STATS.corvetteStrength = { perShip: one, planetDamagePerShip: one * CONSTANTS.orbitalBombardmentPlanetDmgScale }
	})

	it("loses 0.9 of its power for every 100 naval size over the first hundred in orbit", () => {
		const setup = siege()
		const { state, colony, system } = setup
		const fresh = siege()
		spawnShips({ state: fresh.state, empire: ATTACKER, system: fresh.system, kind: "corvette", count: 10 })
		BOMBARDMENT.day({ state })
		BOMBARDMENT.day({ state: fresh.state })
		const base = CONSTANTS.planetHealthMax - BOMBARDMENT.health({ state, colony })
		const doubled = CONSTANTS.planetHealthMax - BOMBARDMENT.health({ state: fresh.state, colony: fresh.colony })
		expect(doubled / base).toBeCloseTo(2 * CONSTANTS.orbitalBombardmentOverFleetFactor, 9)
		expect(system).toBe(fresh.system)
	})

	it("lowers planet health by power x stance damage over (1 + size x 0.08) a day", () => {
		for (const [stance, planetDamage] of [["selective", 0.5], ["indiscriminate", 1], ["armageddon", 1.5]] as const) {
			const setup = siege()
			setup.state.policies[ATTACKER]!.held["orbital-bombardment"] = `orbital-bombardment-${stance}`
			BOMBARDMENT.day({ state: setup.state })
			const expected = (setup.power * CONSTANTS.orbitalBombardmentPlanetDmgScale * planetDamage) / (1 + size(setup) * CONSTANTS.orbitalBombardmentPlanetSizeFactor)
			expect(CONSTANTS.planetHealthMax - BOMBARDMENT.health({ state: setup.state, colony: setup.colony })).toBeCloseTo(expected, 9)
		}
	})

	it("does not bombard without orbit control, without war, or past a hostile fleet", () => {
		const setup = siege()
		const { state, colony, system } = setup
		for (const outpost of state.territory.outposts) if (outpost.system === system) outpost.hp = 5000
		OCCUPATION.clear({ state, system })
		BOMBARDMENT.day({ state })
		expect(BOMBARDMENT.health({ state, colony })).toBe(CONSTANTS.planetHealthMax)
		for (const outpost of state.territory.outposts) if (outpost.system === system) outpost.hp = 0
		OCCUPATION.set({ state, system, occupier: ATTACKER })
		COMBAT.setHostile({ state, a: ATTACKER, b: DEFENDER, hostile: false })
		BOMBARDMENT.day({ state })
		expect(BOMBARDMENT.health({ state, colony })).toBe(CONSTANTS.planetHealthMax)
		COMBAT.setHostile({ state, a: ATTACKER, b: DEFENDER, hostile: true })
		spawnShips({ state, empire: DEFENDER, system, kind: "corvette", count: 1 })
		BOMBARDMENT.day({ state })
		expect(BOMBARDMENT.health({ state, colony })).toBe(CONSTANTS.planetHealthMax)
	})

	it("halves army damage above 75 % health and doubles it below 25 %", () => {
		const trial = (health: number): number => {
			const setup = siege()
			setup.state.policies[ATTACKER]!.held["orbital-bombardment"] = "orbital-bombardment-indiscriminate"
			setup.state.armies.planets.push({ colony: setup.colony, health, quietDays: 0, popCooldown: 0 })
			const defender = garrison({ state: setup.state, colony: setup.colony })[0]!
			const before = defender.health
			BOMBARDMENT.day({ state: setup.state })
			return before - defender.health
		}
		const middle = trial(60)
		expect(middle).toBeGreaterThan(0)
		expect(trial(100) / middle).toBeCloseTo(0.5, 2)
		expect(trial(10) / middle).toBeCloseTo(2, 1)
	})

	it("kills no pops above 75 % health and honours the stance's pop threshold below it", () => {
		const total = (state: GameState, colony: number) => COLONY.totalPops({ groups: state.colonies[colony]!.groups })
		const healthy = siege()
		healthy.state.policies[ATTACKER]!.held["orbital-bombardment"] = "orbital-bombardment-armageddon"
		const pops = total(healthy.state, healthy.colony)
		healthy.state.armies.planets.push({ colony: healthy.colony, health: 80, quietDays: 0, popCooldown: 0 })
		for (let day = 0; day < 40; day++) BOMBARDMENT.day({ state: healthy.state })
		expect(BOMBARDMENT.health({ state: healthy.state, colony: healthy.colony })).toBeLessThan(80)
		const hurt = siege()
		hurt.state.policies[ATTACKER]!.held["orbital-bombardment"] = "orbital-bombardment-armageddon"
		hurt.state.armies.planets.push({ colony: hurt.colony, health: 50, quietDays: 0, popCooldown: 0 })
		for (let day = 0; day < 40; day++) BOMBARDMENT.day({ state: hurt.state })
		expect(total(hurt.state, hurt.colony)).toBeLessThan(pops)
		expect(hurt.state.armies.ledger[DEFENDER]!.popsKilled).toBeCloseTo(pops - total(hurt.state, hurt.colony), 6)
		const selective = siege()
		selective.state.policies[ATTACKER]!.held["orbital-bombardment"] = "orbital-bombardment-indiscriminate"
		selective.state.armies.planets.push({ colony: selective.colony, health: 50, quietDays: 0, popCooldown: 0 })
		const lone = selective.state.colonies[selective.colony]!.groups[0]!
		lone.count = TABLES.armies().stances[1]!.minPopsToKill - 1
		selective.state.colonies[selective.colony]!.groups = [lone]
		for (let day = 0; day < 40; day++) BOMBARDMENT.day({ state: selective.state })
		expect(selective.state.armies.ledger[DEFENDER]!.popsKilled).toBe(0)
	})

	it("selective stops once the colony has no defenders", () => {
		const setup = siege()
		ROSTER.destroy({ state: setup.state, armies: garrison({ state: setup.state, colony: setup.colony }) })
		BOMBARDMENT.day({ state: setup.state })
		expect(BOMBARDMENT.health({ state: setup.state, colony: setup.colony })).toBe(CONSTANTS.planetHealthMax)
		setup.state.policies[ATTACKER]!.held["orbital-bombardment"] = "orbital-bombardment-indiscriminate"
		BOMBARDMENT.day({ state: setup.state })
		expect(BOMBARDMENT.health({ state: setup.state, colony: setup.colony })).toBeLessThan(CONSTANTS.planetHealthMax)
	})

	it("regenerates 0.05 a day after 60 quiet days and clears the record at full health", () => {
		const setup = siege()
		setup.state.fleets.fleets = []
		setup.state.armies.planets.push({ colony: setup.colony, health: 40, quietDays: 0, popCooldown: 0 })
		for (let day = 0; day < CONSTANTS.planetHealthRegenDelay - 1; day++) BOMBARDMENT.day({ state: setup.state })
		expect(BOMBARDMENT.health({ state: setup.state, colony: setup.colony })).toBe(40)
		for (let day = 0; day < 20; day++) BOMBARDMENT.day({ state: setup.state })
		expect(BOMBARDMENT.health({ state: setup.state, colony: setup.colony })).toBeCloseTo(40 + 20 * CONSTANTS.planetHealthRegen, 9)
		setup.state.armies.planets[0]!.health = CONSTANTS.planetHealthMax - CONSTANTS.planetHealthRegen
		BOMBARDMENT.day({ state: setup.state })
		expect(setup.state.armies.planets).toHaveLength(0)
	})

	it("takes a size-matched planet from 100 to 75 and records the timeline", () => {
		const setup = siege()
		const days: Record<string, number> = {}
		const armyDays: Record<string, number> = {}
		for (const stance of ["selective", "indiscriminate", "armageddon"] as const) {
			const trial = siege()
			trial.state.policies[ATTACKER]!.held["orbital-bombardment"] = `orbital-bombardment-${stance}`
			let count = 0
			while (BOMBARDMENT.health({ state: trial.state, colony: trial.colony }) > 75 && count < 2000) {
				for (const army of garrison({ state: trial.state, colony: trial.colony })) army.health = 250
				BOMBARDMENT.day({ state: trial.state })
				count += 1
			}
			days[stance] = count
			const clearing = siege()
			clearing.state.policies[ATTACKER]!.held["orbital-bombardment"] = `orbital-bombardment-${stance}`
			let cleared = 0
			while (garrison({ state: clearing.state, colony: clearing.colony }).length > 0 && cleared < 400) {
				BOMBARDMENT.day({ state: clearing.state })
				cleared += 1
			}
			armyDays[stance] = cleared
		}
		STATS.bombardment = { tenCorvettes: { planetSize: size(setup), daysTo75Health: days, daysUntilFourDefenseArmiesDead: armyDays } }
		expect(days.selective).toBeGreaterThan(days.indiscriminate!)
		expect(days.indiscriminate).toBeGreaterThan(days.armageddon!)
	})

	afterAll(() => {
		mkdirSync("stats/starreach", { recursive: true })
		writeFileSync("stats/starreach/armies.json", JSON.stringify(STATS, null, 2))
	})
})
