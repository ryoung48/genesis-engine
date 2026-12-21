import { afterAll, describe, expect, it } from "vitest"
import { ROSTER } from "@/model/starreach/armies/roster"
import { FLAGS } from "@/model/starreach/flags"
import type { Leader } from "@/model/starreach/leaders/types"
import { SHROUD_DELVE } from "@/model/starreach/shroud/delve"
import { SHROUD_FLAGS } from "@/model/starreach/shroud/flags"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import type { ShroudOp } from "@/model/starreach/tables/types"
import { resetRegistry } from "@/test/starreach/economy-fixture"
import { quietGame } from "@/test/starreach/fleets-fixture"

const DELVE = TABLES.shroud().delve
let EMPIRE = 0

function game(seed: string): GameState {
	const state = quietGame({ seed, sources: [] })
	EMPIRE = state.empireTypes.findIndex((type) => type.kind === "regular")
	state.shroud[EMPIRE]!.accessed = true
	state.shroud[EMPIRE]!.breached = true
	return state
}

function leaderOf({ id, traits }: { id: number; traits: string[] }): Leader {
	return { name: `L${id}`, class: "commander", ethic: "", birthDay: 0, traits, pendingNegative: 0, id, level: 1, xp: 0, offer: [], assignment: { kind: "none" }, council: "", isRuler: false, isHeir: false, isNode: false, engaged: false, battleKills: 0 }
}

function find(op: ShroudOp[], kind: string): ShroudOp[] {
	const found: ShroudOp[] = []
	for (const entry of op) {
		if (entry.op === kind) found.push(entry)
		if (entry.op === "later") found.push(...find(entry.ops, kind))
		if (entry.op === "planet") found.push(...find(entry.ops, kind))
		if (entry.op === "roll") for (const branch of entry.branches) found.push(...find(branch.ops, kind))
	}
	return found
}

function optionOps(id: string): ShroudOp[] {
	return SHROUD_DELVE.EVENTS.get(id)!.options.flatMap((option) => option.ops)
}

afterAll(resetRegistry)

describe("starreach shroud delve effects (M46d)", () => {
	it("extracts the planet modifier rolls of 3020, 3025 and 3027 as features with body weights", () => {
		expect(find(optionOps("3020"), "feature").length).toBeGreaterThan(0)
		const rolls = find(optionOps("3025"), "roll")
		expect(rolls).toHaveLength(2)
		const featureIds = new Set(TABLES.worlds().features.map((row) => row.id))
		for (const feature of find(optionOps("3025"), "feature")) expect(featureIds.has((feature as { feature: string }).feature)).toBe(true)
	})

	it("a planet roll adds one feature that the body does not already exclude", () => {
		const state = game("shroud-feature-roll")
		const colony = state.colonies.find((entry) => entry.empire === EMPIRE)!
		state.worlds.features.features[colony.body] = ["lush"]
		const op: ShroudOp = {
			op: "planet",
			scope: "owned",
			limit: { op: "const", value: true },
			ops: [{ op: "roll", branches: [{ weight: { base: 1, modifiers: [{ factor: 0, when: { op: "has-feature", value: "lush" } }] }, ops: [{ op: "feature", feature: "bleak" }] }, { weight: { base: 1, modifiers: [] }, ops: [{ op: "feature", feature: "natural-beauty" }] }] }],
		}
		SHROUD_DELVE.run({ state, empire: EMPIRE, ops: [op], rng: STATE.rng({ state }) })
		const held = state.worlds.features.features[colony.body]!
		expect(held).toContain("natural-beauty")
		expect(held).not.toContain("bleak")
	})

	it("3061 exiles a leader, 3063 returns it after five years with the shroud-warped trait and frozen age", () => {
		const state = game("shroud-exile")
		state.leaders[EMPIRE]!.roster.push(leaderOf({ id: 900, traits: [] }))
		const before = state.leaders[EMPIRE]!.roster.length
		const ops = optionOps("3060")
		expect(find(ops, "exile-leader")).toHaveLength(1)
		expect(find(ops, "return-leader")).toHaveLength(1)
		SHROUD_DELVE.run({ state, empire: EMPIRE, ops: [find(ops, "exile-leader")[0]!, find(ops, "later")[0]!], rng: STATE.rng({ state }) })
		expect(state.leaders[EMPIRE]!.roster.length).toBe(before - 1)
		expect(Object.keys(state.shroud[EMPIRE]!.exiled)).toHaveLength(1)
		state.day = 1799
		SHROUD_DELVE.due({ state, empire: EMPIRE })
		expect(state.leaders[EMPIRE]!.roster.length).toBe(before - 1)
		state.day = 1800
		SHROUD_DELVE.due({ state, empire: EMPIRE })
		const back = state.leaders[EMPIRE]!.roster.find((leader) => leader.id === 900)!
		expect(back.traits).toContain("shroud-warped")
		expect(back.birthDay).toBe(1800)
		expect(state.shroud[EMPIRE]!.exiled).toEqual({})
	})

	it("3250 gives shroud-age to leaders with a psionic leader trait only", () => {
		const state = game("shroud-age")
		state.leaders[EMPIRE]!.roster.push(leaderOf({ id: 901, traits: ["psionic"] }), leaderOf({ id: 902, traits: [] }))
		SHROUD_DELVE.run({ state, empire: EMPIRE, ops: find(optionOps("3250"), "leader-trait"), rng: STATE.rng({ state }) })
		const roster = state.leaders[EMPIRE]!.roster
		expect(roster.find((leader) => leader.id === 901)!.traits).toContain("shroud-age")
		expect(roster.find((leader) => leader.id === 902)!.traits).not.toContain("shroud-age")
	})

	it("maps the five boon keys and applies morale as a share of the maximum", () => {
		const keys = new Set(DELVE.boons.good.concat(DELVE.boons.bad).flat().flatMap((op) => (op.op === "story" && op.story.op === "modifier" ? op.story.modifiers.map((entry) => entry.key) : [])))
		for (const key of ["ship-evasion-mult", "army-morale", "influence-mult", "ship-sensor-range", "ship-hyperlane-range"]) expect(keys.has(key as never)).toBe(true)
		expect(ROSTER.maxMorale({ kind: "defense", mods: { "army-morale": 0.5 } })).toBeCloseTo(ROSTER.maxMorale({ kind: "defense", mods: {} }) * 1.5, 9)
	})

	it("the delve counters and the on_shroud_delve pool", () => {
		const state = game("shroud-pre")
		SHROUD_DELVE.pre({ state, empire: EMPIRE })
		expect(FLAGS.value({ state, empire: EMPIRE, flag: "non_component_delve_count" })).toBe(0)
		SHROUD_DELVE.pre({ state, empire: EMPIRE })
		SHROUD_DELVE.pre({ state, empire: EMPIRE })
		expect(FLAGS.value({ state, empire: EMPIRE, flag: "non_component_delve_count" })).toBe(2)
		expect(FLAGS.value({ state, empire: EMPIRE, flag: "songs_delve_count" })).toBe(3)
		SHROUD_FLAGS.refresh({ state, empire: EMPIRE })
		expect(DELVE.onDelve.map((entry) => entry.event)).toEqual(["5115", "11250"])
		expect(SHROUD_DELVE.eligible({ state, empire: EMPIRE, pool: DELVE.onDelve })).toEqual([])
	})
})
