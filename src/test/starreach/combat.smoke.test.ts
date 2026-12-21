import { mkdirSync, writeFileSync } from "node:fs"
import { afterEach, describe, expect, it } from "vitest"
import { COMBAT } from "@/model/starreach/combat"
import { DESIGNER } from "@/model/starreach/designs"
import { COMPONENTS } from "@/model/starreach/designs/components"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierSource } from "@/model/starreach/modifiers/types"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { battleline, quietGame, restore, spawnShips, unlockHulls } from "@/test/starreach/fleets-fixture"

const SEED = "combat-1"
const TRIALS = 3000
const BATTLE_LIMIT_DAYS = 60
const TOLERANCE = 0.03
const STATS: Record<string, unknown> = {}

function arena(sources: ModifierSource[] = []): { state: GameState; system: number } {
	const state = quietGame({ seed: SEED, sources })
	unlockHulls({ state, empire: 0 })
	unlockHulls({ state, empire: 1 })
	state.fleets.fleets = []
	for (const empire of [0, 1]) SHIPS.refreshUpkeep({ state, empire })
	COMBAT.setHostile({ state, a: 0, b: 1, hostile: true })
	return { state, system: state.galaxy.systemOwner.findIndex((owner) => owner === -1) }
}

function held({ state, empire, system }: { state: GameState; empire: number; system: number }): number {
	return state.fleets.fleets
		.filter((fleet) => fleet.empire === empire && fleet.system === system && fleet.travelLeft === 0)
		.reduce((sum, fleet) => sum + fleet.ships.length, 0)
}

function dailyDamage({ state, empire, kind }: { state: GameState; empire: number; kind: "corvette" }): number {
	const design = DESIGNER.current({ state, empire, hull: kind })!
	let total = 0
	for (const group of design.weapons) {
		const weapon = COMPONENTS.weapon({ id: group.component })
		total += group.count * COMPONENTS.averageDamage({ weapon }) * (COMBAT.COMBAT_TICKS_PER_DAY / weapon.cooldown)
	}
	return total
}

describe("starreach combat", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("hit chance is accuracy minus the evasion tracking cannot cover, clamped to 0..1", () => {
		const weapon = COMPONENTS.weapon({ id: "mass-driver-small-1" })
		expect(COMBAT.hitChance({ weapon, tracking: 0, evasion: 0 })).toBeCloseTo(0.75, 9)
		expect(COMBAT.hitChance({ weapon, tracking: 0, evasion: 0.4 })).toBeCloseTo(0.75, 9)
		expect(COMBAT.hitChance({ weapon, tracking: 0, evasion: 0.6 })).toBeCloseTo(0.65, 9)
		expect(COMBAT.hitChance({ weapon, tracking: 0.5, evasion: 0.6 })).toBeCloseTo(0.75, 9)
		expect(COMBAT.hitChance({ weapon, tracking: 0, evasion: 5 })).toBe(0)
	})

	it("mean daily damage over 3000 seeded days matches the DP7.3 formula within tolerance", () => {
		const { state, system } = arena()
		battleline({ state })
		const attacker = spawnShips({ state, empire: 0, system, kind: "corvette", count: 1 })
		const evasive = spawnShips({ state, empire: 1, system, kind: "corvette", count: 1 })
		const exposed = spawnShips({ state, empire: 1, system, kind: "survey", count: 1 })
		const weapon = COMPONENTS.weapon({ id: "mass-driver-small-1" })
		const base = dailyDamage({ state, empire: 0, kind: "corvette" })
		const hitEvasive = COMBAT.hitChance({ weapon, tracking: 0, evasion: 0.6 })
		const hitExposed = COMBAT.hitChance({ weapon, tracking: 0, evasion: 0 })
		const targets = [evasive.ships[0]!, exposed.ships[0]!]
		for (const ship of targets) ship.layers = { shield: 0, armor: 0, hull: 1e9 }
		let taken = 0
		for (let trial = 0; trial < TRIALS; trial++) {
			for (const ship of targets) ship.layers.hull = 1e9
			for (const ship of [...targets, attacker.ships[0]!]) ship.xp = 0
			attacker.ships[0]!.layers = { ...attacker.ships[0]!.max }
			COMBAT.day({ state })
			for (const ship of targets) taken += 1e9 - ship.layers.hull
		}
		const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: 0 } })
		const power = (1 + (mods["weapon-damage"] ?? 0)) * (1 + (mods["ship-fire-rate"] ?? 0))
		const expected = (base * power * (hitEvasive + hitExposed)) / 2
		expect(attacker.ships.length).toBe(1)
		expect(Math.abs(taken / TRIALS / expected - 1)).toBeLessThan(TOLERANCE)
		STATS.dailyDamage = { expectedPerDay: expected, observedPerDay: taken / TRIALS, hitEvasive, hitExposed }
	})

	it("damage passes shield, armor and hull in order and shields recharge only out of combat", () => {
		const { state, system } = arena()
		const attacker = spawnShips({ state, empire: 0, system, kind: "corvette", count: 1 })
		const target = spawnShips({ state, empire: 1, system, kind: "survey", count: 1 })
		const ship = target.ships[0]!
		ship.max = { shield: 50, armor: 50, hull: 200 }
		ship.layers = { shield: 50, armor: 50, hull: 200 }
		ship.regen = 2
		COMBAT.day({ state })
		expect(ship.layers.shield).toBeLessThan(50)
		expect(ship.layers.hull).toBe(200)
		for (let day = 0; day < 40 && ship.layers.hull === 200; day++) COMBAT.day({ state })
		expect(ship.layers.shield).toBe(0)
		expect(ship.layers.armor).toBe(0)
		expect(ship.layers.hull).toBeLessThan(200)
		const bystander = spawnShips({ state, empire: 1, system: state.galaxy.homes[2]!, kind: "corvette", count: 1 }).ships[0]!
		bystander.layers.shield = 10
		COMBAT.day({ state })
		expect(bystander.layers.shield).toBeCloseTo(10.5, 9)
		attacker.ships[0]!.layers.shield = 0
		COMBAT.day({ state })
		expect(attacker.ships[0]!.layers.shield).toBe(0)
	})

	it("ships at 0 hull are destroyed, empty fleets vanish and upkeep falls", () => {
		const { state, system } = arena()
		spawnShips({ state, empire: 0, system, kind: "corvette", count: 10 })
		const lone = spawnShips({ state, empire: 1, system, kind: "survey", count: 1 })
		const upkeep = state.stockpiles[1]!.shipUpkeep.energy
		const destroyed = []
		for (let day = 0; day < 30 && FLEETS.find({ state, id: lone.id }) !== undefined; day++) destroyed.push(...COMBAT.day({ state }))
		expect(FLEETS.find({ state, id: lone.id })).toBeUndefined()
		expect(destroyed).toEqual([{ empire: 1, system, kind: "survey", navalSize: 0, alloys: SHIPS.spec({ state, empire: 1, kind: "survey", design: SHIPS.NO_DESIGN }).cost.alloys }])
		expect(state.stockpiles[1]!.shipUpkeep.energy).toBeCloseTo(upkeep - SHIPS.CIVILIAN.survey.upkeepEnergy * Math.max(0, 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire: 1 } })["ship-upkeep"] ?? 0)), 9)
	})

	it("10 corvettes against 1 cruiser end with the cruiser gone or withdrawn inside 60 days, and 2 corvettes lose the field", () => {
		const results: Record<string, { days: number; corvettesHeld: number; cruiserHeld: number }> = {}
		for (const corvettes of [10, 2]) {
			const { state, system } = arena()
			spawnShips({ state, empire: 0, system, kind: "corvette", count: corvettes })
			spawnShips({ state, empire: 1, system, kind: "cruiser", count: 1 })
			let days = 0
			while (days < BATTLE_LIMIT_DAYS * 10 && held({ state, empire: 0, system }) > 0 && held({ state, empire: 1, system }) > 0) {
				COMBAT.day({ state })
				days += 1
			}
			results[String(corvettes)] = {
				days,
				corvettesHeld: held({ state, empire: 0, system }),
				cruiserHeld: held({ state, empire: 1, system }),
			}
		}
		expect(results["10"]!.days).toBeLessThan(BATTLE_LIMIT_DAYS)
		expect(results["10"]!.cruiserHeld).toBe(0)
		expect(results["10"]!.corvettesHeld).toBeGreaterThan(0)
		expect(results["2"]!.corvettesHeld).toBe(0)
		expect(results["2"]!.cruiserHeld).toBe(1)
		STATS.corvettesVsCruiser = results
	})

	it("fleets in transit do not fight, nor do empires that are not hostile", () => {
		const { state, system } = arena()
		const attacker = spawnShips({ state, empire: 0, system, kind: "corvette", count: 3 })
		const target = spawnShips({ state, empire: 1, system, kind: "survey", count: 1 })
		COMBAT.setHostile({ state, a: 1, b: 0, hostile: false })
		COMBAT.day({ state })
		expect(target.ships[0]!.layers.hull).toBe(target.ships[0]!.max.hull)
		expect(COMBAT.hostile({ state, a: 0, b: 1 })).toBe(false)
		COMBAT.setHostile({ state, a: 1, b: 0, hostile: true })
		expect(COMBAT.hostile({ state, a: 0, b: 1 })).toBe(true)
		attacker.travelLeft = 5
		COMBAT.day({ state })
		expect(target.ships[0]!.layers.hull).toBe(target.ships[0]!.max.hull)
		attacker.travelLeft = 0
		COMBAT.day({ state })
		expect(target.ships[0]!.layers.shield + target.ships[0]!.layers.armor + target.ships[0]!.layers.hull).toBeLessThan(
			target.ships[0]!.max.shield + target.ships[0]!.max.armor + target.ships[0]!.max.hull,
		)
	})

	it("warships shoot a hostile outpost only once no ship is left to shoot, and an outpost never fires", () => {
		const { state } = arena()
		const system = state.galaxy.homes[1]!
		const outpost = state.territory.outposts.find((entry) => entry.empire === 1 && entry.system === system)!
		const raiders = spawnShips({ state, empire: 0, system, kind: "corvette", count: 3 })
		const defender = spawnShips({ state, empire: 1, system, kind: "corvette", count: 1 })
		COMBAT.day({ state })
		const level = STARBASE_CATALOG.level({ rank: STARBASE_RECORDS.read({ state, system, empire: 1 }).level })
		expect(outpost.hp).toBe(level.hp)
		expect(outpost.armor).toBe(level.armor)
		for (let day = 0; day < 200 && FLEETS.find({ state, id: defender.id }) !== undefined; day++) COMBAT.day({ state })
		expect(FLEETS.find({ state, id: defender.id })).toBeUndefined()
		const before = outpost.armor + outpost.hp
		COMBAT.day({ state })
		expect(outpost.armor + outpost.hp).toBeLessThan(before)
		for (let day = 0; day < 2000 && outpost.hp > 0; day++) COMBAT.day({ state })
		expect(outpost.armor).toBe(0)
		expect(outpost.hp).toBe(0)
		const health = raiders.ships.map((ship) => ship.layers.hull)
		COMBAT.day({ state })
		expect(outpost.hp).toBe(0)
		expect(raiders.ships.map((ship) => ship.layers.hull)).toEqual(health)
	})

	it("a construction ship destroyed in battle cancels its project", () => {
		const { state } = arena()
		const home = state.galaxy.homes[1]!
		const builder = spawnShips({ state, empire: 1, system: home, kind: "construction", count: 1 })
		state.territory.projects.push({ kind: "outpost", empire: 1, ship: builder.id, system: home, body: -1, remaining: 100, totalDays: 100 })
		spawnShips({ state, empire: 0, system: home, kind: "corvette", count: 10 })
		for (let day = 0; day < 40 && FLEETS.find({ state, id: builder.id }) !== undefined; day++) COMBAT.day({ state })
		expect(FLEETS.find({ state, id: builder.id })).toBeUndefined()
		TICK.advance({ state, days: 1 })
		expect(state.territory.projects.length).toBe(0)
	})

	it("weapon-damage and ship-fire-rate sources raise the damage dealt", () => {
		const source: ModifierSource = ({ scope }) => (scope.kind === "empire" && scope.empire === 0 ? { "weapon-damage": 0.5, "ship-fire-rate": 0.2 } : {})
		const taken: number[] = []
		const power: number[] = []
		for (const sources of [[], [source]]) {
			const { state, system } = arena(sources)
			const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: 0 } })
			power.push((1 + (mods["weapon-damage"] ?? 0)) * (1 + (mods["ship-fire-rate"] ?? 0)))
			spawnShips({ state, empire: 0, system, kind: "corvette", count: 1 })
			const target = spawnShips({ state, empire: 1, system, kind: "survey", count: 1 }).ships[0]!
			target.layers = { shield: 0, armor: 0, hull: 1e9 }
			COMBAT.day({ state })
			taken.push(1e9 - target.layers.hull)
		}
		expect(taken[1]! / taken[0]!).toBeCloseTo(power[1]! / power[0]!, 6)
		expect(power[1]! / power[0]!).toBeGreaterThan(1.5)
	})

	it("ships in their own systems repair 10 percent of armor and hull a month", () => {
		const { state } = arena()
		const home = state.galaxy.homes[0]!
		const ship = spawnShips({ state, empire: 0, system: home, kind: "corvette", count: 1 }).ships[0]!
		ship.layers = { shield: 100, armor: 0, hull: 20 }
		COMBAT.repair({ state })
		expect(ship.layers.armor).toBeCloseTo(ship.max.armor * COMBAT.REPAIR_PER_MONTH, 9)
		expect(ship.layers.hull).toBeCloseTo(20 + ship.max.hull * COMBAT.REPAIR_PER_MONTH, 9)
		const away = spawnShips({ state, empire: 0, system: state.galaxy.homes[3]!, kind: "corvette", count: 1 }).ships[0]!
		away.layers = { shield: 100, armor: 0, hull: 20 }
		COMBAT.repair({ state })
		expect(away.layers.hull).toBe(20)
		for (let month = 0; month < 12; month++) COMBAT.repair({ state })
		expect(ship.layers.hull).toBe(ship.max.hull)
	})

	it("a battle survives serialize, deserialize and hash, and replays identically", () => {
		const { state, system } = arena()
		spawnShips({ state, empire: 0, system, kind: "corvette", count: 5 })
		spawnShips({ state, empire: 1, system, kind: "corvette", count: 5 })
		for (let day = 0; day < 10; day++) COMBAT.day({ state })
		const copy = restore(state)
		expect(STATE.hash(copy)).toBe(STATE.hash(state))
		for (let day = 0; day < 10; day++) {
			COMBAT.day({ state })
			COMBAT.day({ state: copy })
		}
		expect(STATE.hash(copy)).toBe(STATE.hash(state))
		mkdirSync("stats/starreach", { recursive: true })
		writeFileSync("stats/starreach/combat.json", JSON.stringify(STATS, null, 2))
	})
})
