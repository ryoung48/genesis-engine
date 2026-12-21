import { beforeAll, describe, expect, it } from "vitest"
import { FALLEN_GUARDIANS } from "@/model/starreach/actors/fallen/guardians"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { GALACTIC_FLAGS } from "@/model/starreach/diplomacy/community/flags"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { STARBASE_REQUIREMENTS } from "@/model/starreach/starbases/requirements"
import { STORY_EFFECTS } from "@/model/starreach/story-effects"
import { TABLES } from "@/model/starreach/tables"
import { CRISIS_PATH } from "@/model/starreach/crisis-paths"
import { DESIGNER } from "@/model/starreach/designs"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { FLAGS } from "@/model/starreach/flags"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { GameState } from "@/model/starreach/state/types"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { defaultEmpire } from "./economy-fixture"
import { spawnShips } from "./fleets-fixture"

const PERK = "galactic-hyperthermia"
const MONTH = 30
let base: GameState
let empire = -1

function holder(levels: number): GameState {
	const state = structuredClone(base)
	state.traditions[empire]!.perks.push(PERK)
	FLAGS.raise({ state, empire, flag: "Hyperthermia_Lv1_unlocked" })
	state.day += MONTH
	CRISIS_PATH.month({ state })
	for (let level = 1; level <= levels; level++) FLAGS.raise({ state, empire, flag: `crisis_level:crisis_hyperthermia_level_${level}` })
	state.stockpiles[empire]!.resources["entropy-crystals"] = 5000
	DESIGNER.refresh({ state, empire })
	return state
}

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "m43g-a", shape: "spiral_2", eras: { midGameStart: 3, endGameStart: 60 } })
	empire = defaultEmpire({ state: base, kind: "regular" })
}, 240_000)

describe("crisis empire hulls", () => {
	it("offers no ember hull before its crisis level, then a cruiser at level 3 and a battleship at level 5, paid in entropy crystals", () => {
		const plain = structuredClone(base)
		expect(DESIGNER.current({ state: plain, empire, hull: "ember-cruiser" })).toBeUndefined()
		const third = holder(3)
		const cruiser = DESIGNER.current({ state: third, empire, hull: "ember-cruiser" })!
		expect(cruiser.stats.cost).toEqual({ "entropy-crystals": 225 })
		expect([cruiser.stats.upkeepEnergy, cruiser.stats.upkeepEntropy, cruiser.stats.upkeepAlloys, cruiser.stats.navalSize]).toEqual([4, 2, 0, 20])
		expect(DESIGNER.current({ state: third, empire, hull: "ember-battleship" })).toBeUndefined()
		const fifth = holder(5)
		const battleship = DESIGNER.current({ state: fifth, empire, hull: "ember-battleship" })!
		expect(battleship.stats.cost).toEqual({ "entropy-crystals": 550 })
		expect([battleship.stats.upkeepEnergy, battleship.stats.upkeepEntropy, battleship.stats.navalSize]).toEqual([8, 4, 40])
		expect(SHIPS.buildable({ state: fifth, empire, kind: "ember-battleship" })).toBe(true)
	})

	it("charges the entropy upkeep of a fleet to the entropy crystal flow", () => {
		const state = holder(3)
		spawnShips({ state, empire, system: state.galaxy.homes[empire]!, kind: "ember-cruiser", count: 2 })
		expect(state.stockpiles[empire]!.shipUpkeep["entropy-crystals"]).toBe(4)
	})
})

describe("crisis empire perks", () => {
	it("applies the ember speed and damage perks and the entropy shortage penalty", () => {
		const state = holder(5)
		const record = CRISIS_PATH.recordOf({ state, empire })!
		record.level = 5
		MODIFIERS.invalidate()
		const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
		expect(mods["ship-speed:ember-cruiser"]).toBeCloseTo(0.3, 6)
		expect(mods["ship-weapon-damage:ember-battleship"]).toBeCloseTo(0.25, 6)
		expect(mods["bombard-damage"]).toBeGreaterThanOrEqual(0.3)
		expect(mods["job-naval-cap:researcher"]).toBeGreaterThanOrEqual(1)
		const before = mods["weapon-damage"] ?? 0
		state.stockpiles[empire]!.resources["entropy-crystals"] = 0
		state.stockpiles[empire]!.net["entropy-crystals"] = -3
		MODIFIERS.invalidate()
		expect(MODIFIERS.of({ state, scope: { kind: "empire", empire } })["weapon-damage"]).toBeCloseTo(before - 0.5, 6)
	})

	it("gives the perk holder the crisis personality", () => {
		const state = holder(1)
		CRISIS_PATH.recordOf({ state, empire })
		expect(PERSONALITY.of({ state, empire }).id).toBe("hyperthermia-empire")
	})
})

describe("crisis empire building and chain rules", () => {
	it("allows the centrifuge only above a black hole or multiple star", () => {
		const state = holder(1)
		const row = STARBASE_CATALOG.building({ id: "gravitational-centrifuge" })!
		const classes = state.worlds.systems.starClass
		const fits = (id: number) => classes[id] === "black-hole" || classes[id]!.startsWith("binary") || classes[id]!.startsWith("trinary")
		const multiple = classes.findIndex((_, id) => fits(id))
		const single = classes.findIndex((_, id) => !fits(id))
		const base = (system: number) => ({ empire, system, level: 0, modules: [], buildings: [], platforms: 0, queue: [], derived: { detection: 0, weaponRange: 0, hangars: [] } }) as never
		expect(STARBASE_REQUIREMENTS.building({ state, starbase: base(single), row })).toBe("wrong-site")
		if (multiple >= 0) expect(STARBASE_REQUIREMENTS.building({ state, starbase: base(multiple), row })).toBeNull()
	})

	it("creates a marauder cruiser and a colony ship for the 2531 options", () => {
		const state = structuredClone(base)
		const before = state.fleets.fleets.length
		STORY_EFFECTS.apply({ state, empire, ops: [{ op: "create-ship", ship: "marauder-cruiser" }, { op: "create-ship", ship: "colonizer" }], where: { system: state.galaxy.homes[empire]!, body: -1 }, rng: { random: () => 0.5 } as never })
		expect(state.fleets.fleets.length).toBe(before + 2)
		expect(state.fleets.fleets.slice(-1)[0]!.role).toBe("colony")
	})

	it("adds the tunnel job bonus per pod on the cosmic dawn homeworld", () => {
		const state = structuredClone(base)
		FLAGS.raise({ state, empire, flag: "cosmic_dawn_homeworld" })
		FLAGS.add({ state, empire, flag: "cd_pods_var", amount: 3 })
		FLAGS.raise({ state, empire, flag: "cosmic_dawn_tunnel_researcher_flag" })
		MODIFIERS.invalidate()
		const capital = state.colonies.find((colony) => colony.empire === empire)!
		expect(MODIFIERS.of({ state, scope: { kind: "colony", colony: capital.id } })["job-output:researcher"]).toBeGreaterThanOrEqual(0.03 - 1e-9)
	})

	it("lists the three civic start rows and the third option of 1056", () => {
		expect(TABLES.infernals().civicStart.map((row) => row.civics[0])).toEqual(["world-forgers", "galvanic-symbiosis", "pyrolatry"])
		const event = TABLES.situations().events.find((row) => row.id === "infernals.1056")!
		expect(event.options[2]!.ops[0]!.op).toBe("add-monthly-resource")
	})

	it("wakes a flagged guardian once a crisis has happened and only once", () => {
		const state = structuredClone(base)
		const fallen = ACTOR_ROSTER.ofKind({ state, kind: "fallen" })[0]!.empire
		FLAGS.raise({ state, empire: fallen, flag: "guardians_of_the_galaxy" })
		expect(FALLEN_GUARDIANS.due({ state })).toEqual([])
		GALACTIC_FLAGS.set({ state, flag: "galactic_crisis_happened", days: 0 })
		let woke: number[] = []
		for (let month = 0; month < 40 && woke.length === 0; month++) woke = FALLEN_GUARDIANS.due({ state })
		expect(woke).toEqual([fallen])
		expect(FALLEN_GUARDIANS.due({ state })).toEqual([])
	})
})
