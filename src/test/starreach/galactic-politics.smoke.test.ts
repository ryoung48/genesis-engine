import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { AI_COMMUNITY } from "@/model/starreach/ai/community"
import { COMMANDS } from "@/model/starreach/commands"
import { CONDITIONS } from "@/model/starreach/conditions"
import { COLONY } from "@/model/starreach/colonies"
import { COMMUNITY } from "@/model/starreach/diplomacy/community"
import { ENACTMENT } from "@/model/starreach/diplomacy/community/effects"
import { GALACTIC_FLAGS } from "@/model/starreach/diplomacy/community/flags"
import { RESOLUTIONS } from "@/model/starreach/diplomacy/community/resolutions"
import { TARGETS } from "@/model/starreach/diplomacy/community/targets"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierSet } from "@/model/starreach/modifiers/types"
import { OFFERS } from "@/model/starreach/research/offers"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { quietGame } from "@/test/starreach/fleets-fixture"

const SEED = "galactic-politics-1"
const GROUP = [0, 1, 2]

function enact({ state, id, target }: { state: GameState; id: string; target: number }): void {
	const row = RESOLUTIONS.row({ id })!
	if (!row.repeal) state.community.active.push({ id, proposer: 0, day: state.day, target })
	ENACTMENT.enact({ state, row, target })
	state.community.revision += 1
}

function modifiersOf({ state, empire }: { state: GameState; empire: number }): ModifierSet {
	return COMMUNITY.registration.modifierSources[0]!.source({ state, scope: { kind: "empire", empire } }) as ModifierSet
}

void AI_COMMUNITY
void COMMANDS
void CONDITIONS
void COLONY

describe("galactic politics: resolutions with effects and targets", () => {
	let state: GameState

	beforeEach(() => {
		state = quietGame({ seed: SEED, sources: [] })
		for (const a of GROUP) for (const b of GROUP) if (a < b) RELATIONS.meet({ state, a, b })
		state.community.formed = true
		state.community.members = [...GROUP]
		state.community.formedDay = 0
	})

	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("carries every resolution the source lists, with its effects", () => {
		const ids = new Set(TABLES.community().resolutions.map((row) => row.id))
		for (const id of ["galacticreforms-form-council", "sanctions-tech-1", "constitutional-immunity", "council-denouncement", "galactic-focus-crisis-prethoryn", "tiyanki-conservation-act", "galactic-market-relocate"]) expect(ids.has(id)).toBe(true)
		const form = RESOLUTIONS.row({ id: "galacticreforms-form-council" })!
		expect(form.effects).toContainEqual({ kind: "council-size", value: 3 })
		expect(form.effects).toContainEqual({ kind: "council-veto", value: false })
		expect(RESOLUTIONS.row({ id: "council-denouncement" })!.effects).toContainEqual({ kind: "denounce", days: 3600 })
	})

	it("forms, resizes and abolishes the council through resolutions, and the veto needs its own resolution", () => {
		expect(state.community.council).toEqual([])
		enact({ state, id: "galacticreforms-form-council", target: -1 })
		expect(state.community.council).toHaveLength(3)
		expect(state.community.councilVeto).toBe(false)
		expect(GALACTIC_FLAGS.has({ state, flag: "galactic_council_formed" })).toBe(true)
		enact({ state, id: "galacticreforms-enable-council-veto", target: -1 })
		expect(state.community.councilVeto).toBe(true)
		enact({ state, id: "galacticreforms-council-size-1", target: -1 })
		expect(state.community.council).toHaveLength(1)
		enact({ state, id: "galacticreforms-abolish-council", target: -1 })
		expect(state.community.council).toEqual([])
		expect(GALACTIC_FLAGS.has({ state, flag: "galactic_council_formed" })).toBe(false)
	})

	it("seats a permanent councillor and validates targets", () => {
		enact({ state, id: "galacticreforms-form-council", target: -1 })
		const seated = state.community.council[0]!
		expect(TARGETS.valid({ state, proposer: 0, rule: "seat", target: seated })).toBe(true)
		enact({ state, id: "galacticreforms-permanent-seat", target: seated })
		expect(state.community.permanent).toEqual([seated])
		expect(TARGETS.valid({ state, proposer: 0, rule: "seat", target: seated })).toBe(false)
		expect(TARGETS.valid({ state, proposer: 0, rule: "unseat", target: seated })).toBe(true)
		expect(TARGETS.valid({ state, proposer: 0, rule: "none", target: 1 })).toBe(false)
		enact({ state, id: "galacticreforms-revoke-permanent-seat", target: seated })
		expect(state.community.permanent).toEqual([])
	})

	it("grants constitutional immunity to the proposer only while nobody holds it", () => {
		expect(TARGETS.valid({ state, proposer: 1, rule: "immunity", target: 1 })).toBe(true)
		expect(TARGETS.valid({ state, proposer: 1, rule: "immunity", target: 2 })).toBe(false)
		enact({ state, id: "constitutional-immunity", target: 1 })
		expect(state.community.immune).toBe(1)
		expect(TARGETS.valid({ state, proposer: 2, rule: "immunity", target: 2 })).toBe(false)
		expect(TARGETS.valid({ state, proposer: 2, rule: "denounce", target: 1 })).toBe(false)
		enact({ state, id: "constitutional-immunity-repeal", target: 1 })
		expect(state.community.immune).toBe(-1)
	})

	it("applies a sanction only to a denounced member", () => {
		enact({ state, id: "sanctions-tech-1", target: -1 })
		expect(modifiersOf({ state, empire: 1 })["research-speed:all"] ?? 0).toBe(0)
		enact({ state, id: "council-denouncement", target: 1 })
		expect(OFFERS.context({ state, empire: 1 }).galactic.denounced).toBe(true)
		expect(modifiersOf({ state, empire: 1 })["research-speed:all"]).toBeCloseTo(-0.05, 6)
		expect(modifiersOf({ state, empire: 2 })["research-speed:all"] ?? 0).toBe(0)
		state.day += 3601
		COMMUNITY.month({ state })
		expect(state.community.denounced).toEqual([])
		expect(MODIFIERS.of({ state, scope: { kind: "empire", empire: 1 } })["research-speed:all"] ?? 0).toBeLessThan(0.0001)
	})

	it("drops a crisis focus resolution once its crisis flag is gone", () => {
		state.community.active.push({ id: "galactic-focus-crisis-prethoryn", proposer: 0, day: 0, target: -1 })
		COMMUNITY.month({ state })
		expect(state.community.active).toEqual([])
	})

	it("runs the custodian from nomination to the end of the 10800-day term, with extension and perpetual terms", () => {
		enact({ state, id: "galacticreforms-form-council", target: -1 })
		const nominee = state.community.council[0]!
		expect(TARGETS.valid({ state, proposer: 0, rule: "nominate-custodian", target: nominee })).toBe(true)
		enact({ state, id: "galacticreforms-nominate-custodian", target: nominee })
		expect(state.community.custodian).toMatchObject({ empire: nominee, termEnd: state.day + 10800, extended: false })
		const mods = modifiersOf({ state, empire: nominee })
		expect(mods["influence-income"]).toBe(5)
		expect(mods["diplomatic-weight"]).toBeCloseTo(0.3, 6)
		expect(OFFERS.context({ state, empire: nominee }).galactic).toMatchObject({ custodian: true, hasCustodian: true })
		expect(TARGETS.valid({ state, proposer: 0, rule: "nominate-custodian", target: nominee })).toBe(false)
		enact({ state, id: "custodian-extend-custodianship", target: -1 })
		expect(state.community.custodian).toMatchObject({ termEnd: state.day + 21600, extended: true })
		state.day += 21599
		COMMUNITY.month({ state })
		expect(state.community.custodian.empire).toBe(nominee)
		state.day += 1
		COMMUNITY.month({ state })
		expect(state.community.custodian.empire).toBe(-1)
		expect(modifiersOf({ state, empire: nominee })["influence-income"] ?? 0).toBe(0)
	})

	it("ends a perpetual custodianship only by unseating, and drops custodian resolutions with it", () => {
		enact({ state, id: "galacticreforms-form-council", target: -1 })
		const nominee = state.community.council[0]!
		enact({ state, id: "galacticreforms-nominate-custodian", target: nominee })
		enact({ state, id: "custodian-perpetual-custodianship", target: -1 })
		state.day += 100000
		COMMUNITY.month({ state })
		expect(state.community.custodian.empire).toBe(nominee)
		expect(TARGETS.valid({ state, proposer: 0, rule: "unseat-custodian", target: nominee })).toBe(true)
		enact({ state, id: "galacticreforms-unseat-custodian", target: nominee })
		expect(state.community.custodian.empire).toBe(-1)
		COMMUNITY.month({ state })
		expect(state.community.active.map((entry) => entry.id)).not.toContain("custodian-perpetual-custodianship")
	})

	it("pays every member 100 influence once when the pass-a-resolution focus is met", () => {
		const before = GROUP.map((empire) => state.stockpiles[empire]!.resources.influence)
		COMMUNITY.month({ state })
		expect(GROUP.map((empire) => state.stockpiles[empire]!.resources.influence)).toEqual(before)
		GALACTIC_FLAGS.set({ state, flag: "galactic_community_resolution_passed", days: 0 })
		COMMUNITY.month({ state })
		expect(GROUP.map((empire) => state.stockpiles[empire]!.resources.influence)).toEqual(before.map((value) => value + 100))
		expect(GALACTIC_FLAGS.has({ state, flag: "galactic_focus_pass_a_resolution_completed" })).toBe(true)
		COMMUNITY.month({ state })
		expect(GROUP.map((empire) => state.stockpiles[empire]!.resources.influence)).toEqual(before.map((value) => value + 100))
	})

	it("rewards a crisis focus when the crisis is defeated while the focus resolution is active", () => {
		state.actors.crisis = { ...state.actors.crisis, empire: 5, type: "swarm", defeated: false }
		GALACTIC_FLAGS.set({ state, flag: "galactic_focus_pass_a_resolution_completed", days: 0 })
		enact({ state, id: "galactic-focus-crisis-prethoryn", target: -1 })
		const before = state.stockpiles[0]!.resources.influence
		COMMUNITY.month({ state })
		expect(state.community.focusActive).toContain("crisis-prethoryn")
		expect(state.stockpiles[0]!.resources.influence).toBe(before)
		state.actors.crisis.defeated = true
		COMMUNITY.month({ state })
		expect(state.stockpiles[0]!.resources.influence).toBe(before + 100)
	})
})
