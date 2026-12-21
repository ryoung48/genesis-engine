import { beforeAll, describe, expect, it } from "vitest"
import { CRISIS_PATH } from "@/model/starreach/crisis-paths"
import type { PathRecord } from "@/model/starreach/crisis-paths/types"
import { FLAGS } from "@/model/starreach/flags"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { MEGASTRUCTURES } from "@/model/starreach/megastructures"
import type { GameState } from "@/model/starreach/state/types"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { defaultEmpire } from "./economy-fixture"

const PERK = "galactic-hyperthermia"
const MONTH = 30
let base: GameState
let empire = -1
let rival = -1

function holder(stage: string): { state: GameState; record: PathRecord; site: GameState["megastructures"]["sites"][number] } {
	const state = structuredClone(base)
	state.traditions[empire]!.perks.push(PERK)
	FLAGS.raise({ state, empire, flag: "Hyperthermia_Lv1_unlocked" })
	state.day += MONTH
	CRISIS_PATH.month({ state })
	const record = CRISIS_PATH.recordOf({ state, empire })!
	const system = state.galaxy.homes[empire]!
	state.megastructures.sites.push({ id: 900, empire, family: "galactic-crucible", stage, target: "", system, body: -1, ship: -1, remaining: 0 })
	state.day += MONTH
	CRISIS_PATH.month({ state })
	return { state, record, site: state.megastructures.sites.find((entry) => entry.id === 900)! }
}

beforeAll(() => {
	REGISTRY.installAll()
	base = STARREACH_GENERATION.create({ seed: "m43f-a", shape: "spiral_2", eras: { midGameStart: 3, endGameStart: 60 } })
	empire = defaultEmpire({ state: base, kind: "regular" })
	rival = base.galaxy.homes.findIndex((_, other) => other !== empire && base.colonies.some((colony) => colony.empire === other))
}, 240_000)

describe("hyperthermia crucible capture", () => {
	it("halts the crucible when an empire at war takes its system, and the builder taking it back lifts the halt", () => {
		const { state, record, site } = holder("galactic-crucible-2")
		state.wars.active.push({ id: 77, attacker: rival, defender: empire, participants: [{ empire: rival, side: "attackers" }, { empire, side: "defenders" }] } as never)
		state.galaxy.systemOwner[site.system] = rival
		state.day += MONTH
		CRISIS_PATH.month({ state })
		expect(site.empire).toBe(rival)
		expect(record.hyper.halted).toBe(true)
		expect(MEGASTRUCTURES.validate({ state, command: { kind: "upgrade-megastructure", empire: rival, site: site.id, stage: "galactic-crucible-3" } as never }).accepted).toBe(false)
		state.galaxy.systemOwner[site.system] = empire
		state.day += MONTH
		CRISIS_PATH.month({ state })
		expect(site.empire).toBe(empire)
		expect(record.hyper.halted).toBe(false)
	})

	it("ends the crisis flag when the captor of a stage 4 crucible resolves the war, turning it into a stage 5 crucible", () => {
		const { state, site } = holder("galactic-crucible-4")
		FLAGS.raise({ state, empire, flag: "Hyperthermia_ongoing" })
		state.wars.active.push({ id: 78, attacker: rival, defender: empire, participants: [{ empire: rival, side: "attackers" }, { empire, side: "defenders" }] } as never)
		state.galaxy.systemOwner[site.system] = rival
		state.day += MONTH
		CRISIS_PATH.month({ state })
		const war = state.wars.active.pop()!
		state.wars.records.push({ id: war.id, attacker: rival, defender: empire, outcome: "attackers-won", end: state.day + 1, members: [{ empire: rival, side: "attackers" }, { empire, side: "defenders" }] } as never)
		state.day += MONTH
		CRISIS_PATH.month({ state })
		expect(FLAGS.value({ state, empire, flag: "Hyperthermia_ongoing" })).toBe(0)
		expect(site.stage).toBe("galactic-crucible-5")
		expect(site.empire).toBe(rival)
	})

	it("stops the crisis when its empire is destroyed at level five", () => {
		const { state, record } = holder("galactic-crucible-4")
		record.level = 5
		FLAGS.raise({ state, empire, flag: "Hyperthermia_ongoing" })
		state.wars.eliminated.push(empire)
		state.day += MONTH
		CRISIS_PATH.month({ state })
		expect(record.hyper.ended).toBe("stopped")
		expect(FLAGS.value({ state, empire, flag: "Hyperthermia_ongoing" })).toBe(0)
	})
})
