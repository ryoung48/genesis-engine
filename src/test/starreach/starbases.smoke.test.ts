import { afterEach, describe, expect, it } from "vitest"
import { COMBAT } from "@/model/starreach/combat"
import { COMMANDS } from "@/model/starreach/commands"
import { DESIGNER } from "@/model/starreach/designs"
import { COMPONENTS } from "@/model/starreach/designs/components"
import { ECONOMY } from "@/model/starreach/economy"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierSource } from "@/model/starreach/modifiers/types"
import { STARBASES } from "@/model/starreach/starbases"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { STARBASE_DEFENSE } from "@/model/starreach/starbases/defense"
import { STARBASE_INCOME } from "@/model/starreach/starbases/income"
import { NAVAL } from "@/model/starreach/starbases/naval"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import type { GameState } from "@/model/starreach/state/types"
import { STATE } from "@/model/starreach/state"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { quietGame, restore, spawnShips } from "@/test/starreach/fleets-fixture"

const SEED = "starbases-1"
const EMPIRE = 0
const ENEMY = 1
const RICH = 100000

const PLAN_LEVELS = [
	{ id: "outpost", hp: 5000, armor: 2000, alloys: 100, days: 360, energy: 1, modules: 0, buildings: 0, tech: "starbase-1" },
	{ id: "starport", hp: 10000, armor: 4000, alloys: 250, days: 360, energy: 2, modules: 2, buildings: 1, tech: "starbase-2" },
	{ id: "starhold", hp: 20000, armor: 10000, alloys: 1000, days: 720, energy: 3, modules: 4, buildings: 2, tech: "starbase-3" },
	{ id: "star-fortress", hp: 40000, armor: 20000, alloys: 2500, days: 1080, energy: 4, modules: 6, buildings: 3, tech: "starbase-4" },
	{ id: "citadel", hp: 80000, armor: 40000, alloys: 5000, days: 1440, energy: 5, modules: 6, buildings: 4, tech: "starbase-5" },
]

function game(sources: ModifierSource[] = []): GameState {
	const state = quietGame({ seed: SEED, sources })
	for (const stock of state.stockpiles) stock.resources.alloys = RICH
	return state
}

function home(state: GameState, empire = EMPIRE): number {
	return state.galaxy.homes[empire]!
}

function grant(state: GameState, techs: string[]): void {
	state.techs[EMPIRE] = [...new Set([...state.techs[EMPIRE]!, ...techs])]
}

function raise({ state, system, level }: { state: GameState; system: number; level: number }): void {
	const starbase = STARBASE_RECORDS.ensure({ state, system, empire: EMPIRE })
	const before = STARBASE_DEFENSE.maxLayers({ starbase })
	starbase.level = level
	const outpost = STARBASE_RECORDS.outpostAt({ state, system })!
	STARBASE_DEFENSE.grow({ outpost, before, after: STARBASE_DEFENSE.maxLayers({ starbase }) })
}

function claim({ state, count }: { state: GameState; count: number }): number[] {
	const systems: number[] = []
	for (let system = 0; system < state.galaxy.systemCount && systems.length < count; system++) {
		if (state.galaxy.systemOwner[system] !== -1) continue
		state.galaxy.systemOwner[system] = EMPIRE
		state.territory.outposts.push({ empire: EMPIRE, system, hp: 5000, armor: 2000, weapons: [] })
		state.stockpiles[EMPIRE]!.outposts += 1
		systems.push(system)
	}
	return systems
}

function upgradeCommand(state: GameState, system = home(state)) {
	return { kind: "upgrade-starbase", empire: EMPIRE, system } as const
}

function moduleCommand(state: GameState, id: string, system = home(state)) {
	return { kind: "build-starbase-module", empire: EMPIRE, system, module: id } as const
}

function buildingCommand(state: GameState, id: string, system = home(state)) {
	return { kind: "build-starbase-building", empire: EMPIRE, system, building: id } as const
}

function netEnergyDrag({ state, empire }: { state: GameState; empire: number }): number {
	const without = restore(state)
	without.stockpiles[empire]!.shipUpkeep = RESOURCE_STOCK.zero()
	ECONOMY.month({ state })
	ECONOMY.month({ state: without })
	return without.stockpiles[empire]!.net.energy - state.stockpiles[empire]!.net.energy
}

describe("starreach starbases and naval capacity", () => {
	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("the extracted level table matches the plan: hull, armor, cost, days, upkeep, slots and tech", () => {
		PLAN_LEVELS.forEach((plan, rank) => {
			const row = STARBASE_CATALOG.level({ rank })
			expect(row).toMatchObject({
				id: plan.id,
				hp: plan.hp,
				armor: plan.armor,
				cost: { alloys: plan.alloys },
				buildDays: plan.days,
				upkeepEnergy: plan.energy,
				moduleSlots: plan.modules,
				buildingSlots: plan.buildings,
				prerequisites: [plan.tech],
			})
		})
		expect(STARBASE_CATALOG.CONSTANTS).toMatchObject({
			starbaseCapacityBase: 3,
			starbaseCapacitySystemMult: 0.1,
			overCapacityUpkeepMult: 0.25,
			navalCapacityBase: 50,
			navalCapPerSoldier: 4,
		})
	})

	it("an upgrade pays the next level's alloys, needs its tech, queues for its days and swaps in its hull and armor", () => {
		const state = game()
		const [system] = claim({ state, count: 1 }) as [number]
		const stock = state.stockpiles[EMPIRE]!.resources
		for (const [rank, plan] of PLAN_LEVELS.entries()) {
			if (rank === 0) continue
			if (plan.tech !== "starbase-2") {
				expect(COMMANDS.validate({ state, command: upgradeCommand(state, system) })).toEqual({ accepted: false, reason: "missing-tech" })
				grant(state, [plan.tech])
			}
			const before = stock.alloys
			expect(COMMANDS.apply({ state, command: upgradeCommand(state, system) })).toEqual({ accepted: true })
			expect(stock.alloys).toBe(before - plan.alloys)
			expect(COMMANDS.validate({ state, command: upgradeCommand(state, system) })).toEqual({ accepted: false, reason: "upgrade-queued" })
			for (let day = 0; day < plan.days - 1; day++) STARBASES.day({ state })
			expect(STARBASE_RECORDS.read({ state, system, empire: EMPIRE }).level).toBe(rank - 1)
			STARBASES.day({ state })
			const base = STARBASE_RECORDS.read({ state, system, empire: EMPIRE })
			const outpost = STARBASE_RECORDS.outpostAt({ state, system })!
			expect(base.level).toBe(rank)
			expect(outpost.hp).toBeCloseTo(plan.hp, 6)
			expect(outpost.armor).toBeCloseTo(plan.armor, 6)
			stock.alloys = RICH
		}
		expect(COMMANDS.validate({ state, command: upgradeCommand(state, system) })).toEqual({ accepted: false, reason: "max-level" })
		expect(STARBASE_RECORDS.aboveOutpost({ state, empire: EMPIRE })).toBe(2)
	})

	it("rejects foreign, unknown and unaffordable upgrades", () => {
		const state = game()
		const [outer] = claim({ state, count: 1 }) as [number]
		expect(COMMANDS.validate({ state, command: { ...upgradeCommand(state), system: home(state, ENEMY) } })).toEqual({ accepted: false, reason: "not-owner" })
		expect(COMMANDS.validate({ state, command: { ...upgradeCommand(state), system: -1 } })).toEqual({ accepted: false, reason: "unknown-starbase" })
		expect(COMMANDS.validate({ state, command: { ...upgradeCommand(state), empire: 99 } })).toEqual({ accepted: false, reason: "invalid-empire" })
		state.stockpiles[EMPIRE]!.resources.alloys = 249
		expect(COMMANDS.validate({ state, command: upgradeCommand(state, outer) })).toEqual({ accepted: false, reason: "unaffordable" })
	})

	it("module and building slots follow the level, requirements and the queue limit are enforced, and a module may repeat", () => {
		const state = game()
		grant(state, ["space-trading", "interstellar-fleet-traditions"])
		const [outer, second, third] = claim({ state, count: 3 }) as [number, number, number]
		expect(COMMANDS.validate({ state, command: moduleCommand(state, "anchorage", outer) })).toEqual({ accepted: false, reason: "no-slot" })
		expect(COMMANDS.validate({ state, command: buildingCommand(state, "crew-quarters", outer) })).toEqual({ accepted: false, reason: "no-slot" })
		raise({ state, system: outer, level: 1 })
		expect(COMMANDS.validate({ state, command: moduleCommand(state, "nonsense", outer) })).toEqual({ accepted: false, reason: "unknown-item" })
		expect(COMMANDS.apply({ state, command: moduleCommand(state, "shipyard", outer) })).toEqual({ accepted: true })
		expect(COMMANDS.apply({ state, command: moduleCommand(state, "shipyard", outer) })).toEqual({ accepted: true })
		expect(COMMANDS.validate({ state, command: moduleCommand(state, "anchorage", outer) })).toEqual({ accepted: false, reason: "no-slot" })
		expect(COMMANDS.validate({ state, command: buildingCommand(state, "offworld-trading-company", outer) })).toEqual({ accepted: false, reason: "missing-requirement" })
		expect(COMMANDS.validate({ state, command: buildingCommand(state, "defense-grid", outer) })).toEqual({ accepted: false, reason: "missing-tech" })
		expect(COMMANDS.apply({ state, command: buildingCommand(state, "crew-quarters", outer) })).toEqual({ accepted: true })
		expect(COMMANDS.validate({ state, command: buildingCommand(state, "crew-quarters", outer) })).toEqual({ accepted: false, reason: "duplicate" })
		expect(COMMANDS.validate({ state, command: buildingCommand(state, "naval-logistics-office", outer) })).toEqual({ accepted: false, reason: "missing-requirement" })
		expect(COMMANDS.validate({ state, command: buildingCommand(state, "hydroponics-bay", outer) })).toEqual({ accepted: false, reason: "no-slot" })
		raise({ state, system: second, level: 4 })
		for (let order = 0; order < SHIPYARDS.QUEUE_LIMIT; order++) {
			expect(COMMANDS.apply({ state, command: moduleCommand(state, "anchorage", second) })).toEqual({ accepted: true })
		}
		expect(COMMANDS.validate({ state, command: moduleCommand(state, "anchorage", second) })).toEqual({ accepted: false, reason: "queue-full" })
		raise({ state, system: third, level: 1 })
		state.stockpiles[EMPIRE]!.resources.alloys = 49
		expect(COMMANDS.validate({ state, command: moduleCommand(state, "anchorage", third) })).toEqual({ accepted: false, reason: "unaffordable" })
	})

	it("a shipyard module gives the starbase its own queue that launches ships in its system", () => {
		const state = game()
		const [outer] = claim({ state, count: 1 })
		raise({ state, system: outer!, level: 1 })
		expect(state.fleets.yards.map((yard) => yard.system)).toEqual(Array.from(state.galaxy.homes).slice(0, state.galaxy.homes.length - state.actors.records.length))
		expect(COMMANDS.apply({ state, command: moduleCommand(state, "shipyard", outer) })).toEqual({ accepted: true })
		TICK.advance({ state, days: 180 })
		const yard = state.fleets.yards.findIndex((entry) => entry.empire === EMPIRE && entry.system === outer)
		expect(yard).toBeGreaterThanOrEqual(state.galaxy.homes.length - state.actors.records.length)
		expect(SHIPYARDS.yardOf({ state, empire: EMPIRE })).toBe(0)
		const fleets = state.fleets.fleets.length
		expect(COMMANDS.apply({ state, command: { kind: "build-ship", empire: EMPIRE, yard, ship: "corvette" } })).toEqual({ accepted: true })
		TICK.advance({ state, days: 60 })
		expect(state.fleets.fleets.length).toBe(fleets + 1)
		expect(state.fleets.fleets[state.fleets.fleets.length - 1]).toMatchObject({ empire: EMPIRE, role: "military", system: outer })
	})

	it("a 4th starbase above outpost at capacity 3 raises every starbase's upkeep 25 percent", () => {
		const state = game()
		const extra = claim({ state, count: 3 })
		const own = STARBASE_RECORDS.ensure({ state, system: home(state), empire: EMPIRE })
		own.level = 1
		own.modules = []
		own.buildings = []
		raise({ state, system: extra[0]!, level: 1 })
		raise({ state, system: extra[1]!, level: 1 })
		const hub = STARBASE_RECORDS.ensure({ state, system: extra[0]!, empire: EMPIRE })
		hub.modules.push("trading-hub")
		expect(STARBASE_RECORDS.capacity({ state, empire: EMPIRE })).toBeCloseTo(3.4, 9)
		expect(STARBASE_RECORDS.over({ state, empire: EMPIRE })).toBe(0)
		const under = STARBASE_INCOME.flows({ state, empire: EMPIRE, naval: 1 })
		expect(STARBASE_INCOME.upkeepMult({ state, empire: EMPIRE })).toBe(1)
		raise({ state, system: extra[2]!, level: 1 })
		expect(STARBASE_RECORDS.over({ state, empire: EMPIRE })).toBe(1)
		expect(STARBASE_INCOME.upkeepMult({ state, empire: EMPIRE })).toBeCloseTo(1.25, 9)
		const over = STARBASE_INCOME.flows({ state, empire: EMPIRE, naval: 1 })
		expect(under.energy).toBeCloseTo(3 * (1 - 2) - 2, 9)
		expect(over.energy).toBeCloseTo(4 * (1 - 2 * 1.25) - 2 * 1.25, 9)
		expect(under.trade).toBe(8)
		expect(over.trade).toBe(8)
	})

	it("starbase-capacity and starbase-upkeep modifiers move the capacity and the multiplier", () => {
		const bonus: ModifierSource = ({ scope }) => (scope.kind === "empire" && scope.empire === EMPIRE ? { "starbase-capacity": 2, "starbase-upkeep": -0.1 } : {})
		const state = game([bonus])
		expect(STARBASE_RECORDS.capacity({ state, empire: EMPIRE })).toBeCloseTo(3 + 0.1 + 2, 9)
		expect(STARBASE_INCOME.upkeepMult({ state, empire: EMPIRE })).toBeCloseTo(0.9, 9)
	})

	it("module and building upkeep, output and boosts reach the monthly starbase income", () => {
		const state = game()
		const system = home(state)
		raise({ state, system, level: 2 })
		const base = STARBASE_RECORDS.ensure({ state, system, empire: EMPIRE })
		base.modules = ["trading-hub", "solar-panel-network", "anchorage"]
		base.buildings = []
		base.buildings.push("offworld-trading-company")
		const flows = STARBASE_INCOME.flows({ state, empire: EMPIRE, naval: 1 })
		expect(flows.energy).toBeCloseTo(1 - 3 - (2 + 0 + 1) - 1 + 6, 9)
		expect(flows.trade).toBeCloseTo(8 + 4 - 4, 9)
		STARBASES.month({ state })
		expect(state.stockpiles[EMPIRE]!.starbaseIncome.energy).toBeCloseTo(flows.energy, 9)
		const quarters = restore(state)
		STARBASE_RECORDS.ensure({ state: quarters, system, empire: EMPIRE }).buildings = ["crew-quarters"]
		spawnShips({ state: quarters, empire: EMPIRE, system, kind: "corvette", count: 2 })
		const withShips = STARBASE_INCOME.flows({ state: quarters, empire: EMPIRE, naval: 1 })
		const discount = restore(quarters)
		STARBASE_RECORDS.ensure({ state: discount, system, empire: EMPIRE }).buildings = []
		const without = STARBASE_INCOME.flows({ state: discount, empire: EMPIRE, naval: 1 })
		const ships = quarters.fleets.fleets.filter((fleet) => fleet.empire === EMPIRE && fleet.system === system)
		let upkeep = 0
		for (const fleet of ships) for (const ship of fleet.ships) upkeep += SHIPS.upkeepOf({ state: quarters, empire: EMPIRE, ship }).energy
		expect(withShips.energy - without.energy).toBeCloseTo(0.25 * upkeep - 1, 9)
	})

	it("naval capacity is base 50 plus anchorages, soldier jobs and naval-cap, and ships use their hull's size", () => {
		const bonus: ModifierSource = ({ scope }) => (scope.kind === "empire" && scope.empire === EMPIRE ? { "naval-cap": 10 } : {})
		const plain = NAVAL.cap({ state: game(), empire: EMPIRE })
		const state = game([bonus])
		expect(NAVAL.used({ state, empire: EMPIRE })).toBe(15)
		expect(NAVAL.cap({ state, empire: EMPIRE })).toBe(plain + 10)
		const base = STARBASE_RECORDS.ensure({ state, system: home(state), empire: EMPIRE })
		base.modules.push("anchorage", "anchorage")
		base.buildings.push("naval-logistics-office")
		const open = NAVAL.cap({ state, empire: EMPIRE })
		expect(open).toBe(plain + 10 + 2 * (5 + 3))
		const colony = state.colonies.find((entry) => entry.empire === EMPIRE)!
		colony.report.filled.soldier += 300
		expect(NAVAL.cap({ state, empire: EMPIRE })).toBe(open + 3 * 4)
		spawnShips({ state, empire: EMPIRE, system: home(state), kind: "survey", count: 4 })
		expect(NAVAL.used({ state, empire: EMPIRE })).toBe(15)
		spawnShips({ state, empire: EMPIRE, system: home(state), kind: "corvette", count: 2 })
		expect(NAVAL.used({ state, empire: EMPIRE })).toBe(25)
	})

	it("usage over the cap scales ship upkeep by used over cap", () => {
		const state = game()
		const system = home(state)
		STARBASES.month({ state })
		expect(state.stockpiles[EMPIRE]!.navalUpkeepMult).toBe(1)
		const cap = NAVAL.cap({ state, empire: EMPIRE })
		const under = restore(state)
		spawnShips({ state: under, empire: EMPIRE, system, kind: "corvette", count: Math.floor((cap - 15) / 5) })
		STARBASES.month({ state: under })
		expect(NAVAL.used({ state: under, empire: EMPIRE })).toBeLessThanOrEqual(cap)
		expect(under.stockpiles[EMPIRE]!.navalUpkeepMult).toBe(1)
		spawnShips({ state, empire: EMPIRE, system, kind: "corvette", count: Math.floor((cap - 15) / 5) + 1 })
		STARBASES.month({ state })
		const used = NAVAL.used({ state, empire: EMPIRE })
		expect(used).toBeGreaterThan(cap)
		expect(state.stockpiles[EMPIRE]!.navalUpkeepMult).toBeCloseTo(used / cap, 9)
		const upkeep = state.stockpiles[EMPIRE]!.shipUpkeep.energy
		expect(netEnergyDrag({ state, empire: EMPIRE })).toBeCloseTo(upkeep * (used / cap), 6)
		const unscaled = under.stockpiles[EMPIRE]!.shipUpkeep.energy
		expect(netEnergyDrag({ state: under, empire: EMPIRE })).toBeCloseTo(unscaled, 6)
	})

	it("a starbase fires its battery weapons, absorbs hits in armor first, and a plain outpost never fires", () => {
		const state = game()
		const system = home(state)
		COMBAT.setHostile({ state, a: EMPIRE, b: ENEMY, hostile: true })
		state.fleets.fleets = []
		const outpost = STARBASE_RECORDS.outpostAt({ state, system })!
		const target = spawnShips({ state, empire: ENEMY, system, kind: "survey", count: 1 }).ships[0]!
		target.layers = { shield: 0, armor: 0, hull: 1e9 }
		COMBAT.day({ state })
		expect(target.layers.hull).toBe(1e9)
		raise({ state, system, level: 1 })
		const base = STARBASE_RECORDS.ensure({ state, system, empire: EMPIRE })
		const before = STARBASE_DEFENSE.maxLayers({ starbase: base })
		base.modules.push("laser-battery")
		STARBASE_DEFENSE.grow({ outpost, before, after: STARBASE_DEFENSE.maxLayers({ starbase: base }) })
		STARBASE_DEFENSE.refresh({ state, starbase: base })
		expect(outpost.weapons).toEqual([{ component: "laser-medium-1", count: 2 }])
		const weapon = COMPONENTS.weapon({ id: "laser-medium-1" })
		const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })
		const power = (1 + (mods["weapon-damage"] ?? 0)) * (1 + (mods["ship-fire-rate"] ?? 0)) * (1 + STARBASE_CATALOG.CONSTANTS.starbaseFireRateMult)
		const expected = 2 * COMPONENTS.averageDamage({ weapon }) * COMBAT.hitChance({ weapon, tracking: 0, evasion: 0 }) * (COMBAT.COMBAT_TICKS_PER_DAY / weapon.cooldown) * power * weapon.hullDamage
		let taken = 0
		const trials = 300
		for (let day = 0; day < trials; day++) {
			target.layers = { shield: 0, armor: 0, hull: 1e9 }
			COMBAT.day({ state })
			taken += 1e9 - target.layers.hull
		}
		expect(Math.abs(taken / trials / expected - 1)).toBeLessThan(0.03)
		state.fleets.fleets = []
		const raiders = spawnShips({ state, empire: ENEMY, system, kind: "corvette", count: 1 })
		const armorMax = outpost.armor
		raiders.ships[0]!.layers = { shield: 0, armor: 0, hull: 1e9 }
		raiders.ships[0]!.max = { shield: 0, armor: 0, hull: 1e9 }
		for (let day = 0; day < 20; day++) COMBAT.day({ state })
		expect(outpost.armor).toBeLessThan(armorMax)
		expect(outpost.hp).toBeGreaterThan(0)
		const damaged = outpost.armor
		STARBASES.month({ state })
		expect(outpost.armor).toBeCloseTo(Math.min(armorMax, damaged + armorMax * COMBAT.REPAIR_PER_MONTH), 6)
	})

	it("a platform costs the corvette's alloys, adds hull, weapons, naval use and upkeep, and stops at capacity", () => {
		const state = game()
		const [system] = claim({ state, count: 1 }) as [number]
		const design = DESIGNER.current({ state, empire: EMPIRE, hull: "corvette" })!
		const alloys = state.stockpiles[EMPIRE]!.resources.alloys
		const command = { kind: "build-platform", empire: EMPIRE, system } as const
		const baseline = STARBASE_INCOME.flows({ state, empire: EMPIRE, naval: 1 }).energy
		expect(COMMANDS.apply({ state, command })).toEqual({ accepted: true })
		expect(state.stockpiles[EMPIRE]!.resources.alloys).toBeCloseTo(alloys - design.stats.cost.alloys!, 9)
		const used = NAVAL.used({ state, empire: EMPIRE })
		const outpost = STARBASE_RECORDS.outpostAt({ state, system })!
		const hp = outpost.hp
		TICK.advance({ state, days: STARBASE_CATALOG.PLATFORM.buildDays })
		expect(STARBASE_RECORDS.read({ state, system, empire: EMPIRE }).platforms).toBe(1)
		expect(outpost.hp).toBe(hp + STARBASE_CATALOG.PLATFORM.hp)
		expect(NAVAL.used({ state, empire: EMPIRE })).toBe(used + 1)
		expect(outpost.weapons).toEqual(design.weapons)
		const flows = STARBASE_INCOME.flows({ state, empire: EMPIRE, naval: 1 })
		expect(flows.energy - baseline).toBeCloseTo(-design.stats.upkeepEnergy * 0.75, 9)
		for (let order = 1; order < 3; order++) {
			expect(COMMANDS.apply({ state, command })).toEqual({ accepted: true })
			TICK.advance({ state, days: STARBASE_CATALOG.PLATFORM.buildDays })
		}
		expect(COMMANDS.validate({ state, command })).toEqual({ accepted: false, reason: "platform-capacity" })
	})

	it("survives a save and load, and builds identically on a restored copy", () => {
		const state = game()
		const [system] = claim({ state, count: 1 }) as [number]
		raise({ state, system, level: 1 })
		COMMANDS.apply({ state, command: moduleCommand(state, "anchorage", system) })
		COMMANDS.apply({ state, command: buildingCommand(state, "crew-quarters", system) })
		TICK.advance({ state, days: 90 })
		const copy = restore(state)
		expect(STATE.hash(copy)).toBe(STATE.hash(state))
		TICK.advance({ state, days: 120 })
		TICK.advance({ state: copy, days: 120 })
		expect(STATE.hash(copy)).toBe(STATE.hash(state))
		expect(STARBASE_RECORDS.read({ state, system, empire: EMPIRE }).modules).toEqual(["anchorage"])
		expect(STARBASE_RECORDS.read({ state, system, empire: EMPIRE }).buildings).toEqual([])
	})

	it("the home starbase starts as a starport with the file's start rules applied by civic and origin", () => {
		const state = game()
		const base = STARBASE_RECORDS.read({ state, system: home(state), empire: EMPIRE })
		expect(base.level).toBe(1)
		expect(base.modules).toEqual(["shipyard", "solar-panel-network"])
		expect(STARBASE_CATALOG.STARTS.map((row) => row.level)).toContain("starhold")
		const privatized = restore(state)
		privatized.governments[EMPIRE]!.civics = [...privatized.governments[EMPIRE]!.civics, "privatized-exploration"]
		STARBASES.seed({ state: privatized })
		const rich = STARBASE_RECORDS.read({ state: privatized, system: home(privatized), empire: EMPIRE })
		expect(STARBASE_CATALOG.level({ rank: rich.level }).id).toBe("starhold")
		expect(rich.modules).toEqual(["shipyard", "shipyard", "trading-hub", "trading-hub"])
		expect(rich.buildings).toEqual(["crew-quarters", "resource-silo"])
		const dwellers = restore(state)
		dwellers.empireTypes[EMPIRE]!.origin = "void-dwellers"
		STARBASES.seed({ state: dwellers })
		expect(STARBASE_RECORDS.read({ state: dwellers, system: home(dwellers), empire: EMPIRE }).buildings).toEqual(["hydroponics-bay"])
	})

	it("a yard builds as many ships at once as its system's shipyard modules and capital yards allow", () => {
		const state = game()
		const system = home(state)
		const base = STARBASE_RECORDS.read({ state, system, empire: EMPIRE })
		expect(SHIPYARDS.parallel({ state, yard: state.fleets.yards[0]! })).toBe(1)
		base.modules = ["shipyard", "shipyard", "anchorage"]
		expect(SHIPYARDS.parallel({ state, yard: state.fleets.yards[0]! })).toBe(2)
		const yard = state.fleets.yards[0]!
		const fleets = state.fleets.fleets.length
		for (let order = 0; order < 3; order++) expect(COMMANDS.apply({ state, command: { kind: "build-ship", empire: EMPIRE, yard: 0, ship: "corvette" } })).toEqual({ accepted: true })
		const days = yard.orders[0]!.remaining
		for (let day = 0; day < days; day++) SHIPYARDS.day({ state })
		expect(state.fleets.fleets.length).toBe(fleets + 2)
		expect(yard.orders).toHaveLength(1)
		base.buildings.push("capital-yards")
		expect(SHIPYARDS.parallel({ state, yard })).toBe(4)
	})
})

