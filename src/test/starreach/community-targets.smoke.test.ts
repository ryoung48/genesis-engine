import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { CRISIS_DECLARATION } from "@/model/starreach/crisis-declaration"
import { COMMUNITY } from "@/model/starreach/diplomacy/community"
import { CRISIS_STAGE } from "@/model/starreach/diplomacy/community/crisis-stage"
import { ENACTMENT } from "@/model/starreach/diplomacy/community/effects"
import { GALACTIC_FLAGS } from "@/model/starreach/diplomacy/community/flags"
import { RESOLUTIONS } from "@/model/starreach/diplomacy/community/resolutions"
import { COMMUNITY_SCOPES } from "@/model/starreach/diplomacy/community/scopes"
import { TARGETS } from "@/model/starreach/diplomacy/community/targets"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { FLAGS } from "@/model/starreach/flags"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { quietGame } from "@/test/starreach/fleets-fixture"

const GROUP = [0, 1, 2]
const CONSTANTS = TABLES.community().constants[0]
const NOMINATE = "galacticreforms-nominate-custodian"

describe("community: target-dependent weights, breaches, crisis stages and declared crises", () => {
	let state: GameState

	beforeEach(() => {
		state = quietGame({ seed: "community-targets-1", sources: [] })
		for (const a of GROUP) for (const b of GROUP) if (a < b) RELATIONS.meet({ state, a, b })
		state.community.formed = true
		state.community.members = [...GROUP]
		state.community.councilSize = 3
		state.community.council = [...GROUP]
	})

	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("weighs a custodian nomination by the target: twenty times higher for oneself", () => {
		const own = RESOLUTIONS.weightOf({ state, empire: 1, id: NOMINATE, target: 1 })
		const other = RESOLUTIONS.weightOf({ state, empire: 1, id: NOMINATE, target: 2 })
		expect(other).toBeGreaterThan(0)
		expect(own / other).toBeCloseTo(20, 6)
	})

	it("raises the nomination weight with each crisis stage flag", () => {
		const calm = RESOLUTIONS.weightOf({ state, empire: 1, id: NOMINATE, target: 2 })
		GALACTIC_FLAGS.set({ state, flag: "crisis_stage_3", days: 0 })
		expect(RESOLUTIONS.weightOf({ state, empire: 1, id: NOMINATE, target: 2 }) / calm).toBeCloseTo(8, 6)
		GALACTIC_FLAGS.clear({ state, flag: "crisis_stage_3" })
		GALACTIC_FLAGS.set({ state, flag: "crisis_stage_4", days: 0 })
		expect(RESOLUTIONS.weightOf({ state, empire: 1, id: NOMINATE, target: 2 }) / calm).toBeCloseTo(20, 6)
	})

	it("lets the AI propose a nomination once a crisis is at stage 3, preferring itself", () => {
		GALACTIC_FLAGS.set({ state, flag: "crisis_stage_3", days: 0 })
		const options = RESOLUTIONS.proposable({ state, empire: 1 }).filter((option) => option.id === NOMINATE)
		expect(options).toHaveLength(1)
		expect(options[0]!.target).toBe(1)
		expect(options[0]!.weight).toBeGreaterThanOrEqual(CONSTANTS.resolutionVoteProposeThreshold)
	})

	it("reads the proposal threshold of 8 from the defines", () => {
		expect(CONSTANTS.resolutionVoteProposeThreshold).toBe(8)
	})

	it("derives crisis stage flags from the crisis share of the galaxy", () => {
		state.actors.crisis.empire = 3
		state.actors.crisis.type = "swarm"
		state.actors.crisis.defeated = false
		CRISIS_STAGE.month({ state })
		expect(CRISIS_STAGE.held({ state })).toBe(2)
		for (let system = 0; system < state.galaxy.systemOwner.length; system++) state.galaxy.systemOwner[system] = 3
		for (let month = 0; month < 600 && CRISIS_STAGE.held({ state }) < 4; month++) CRISIS_STAGE.month({ state })
		expect(CRISIS_STAGE.held({ state })).toBe(4)
		expect(GALACTIC_FLAGS.has({ state, flag: "crisis_stage_4" })).toBe(true)
		expect(GALACTIC_FLAGS.has({ state, flag: "crisis_stage_2" })).toBe(false)
		state.actors.crisis.defeated = true
		CRISIS_STAGE.month({ state })
		expect(CRISIS_STAGE.held({ state })).toBe(0)
	})

	it("compiles the breach clauses over species, traits, overlords and naval capacity", () => {
		const breaching = TABLES.community().resolutions.filter((row) => row.hasBreach && JSON.stringify(row.breach) !== JSON.stringify({ op: "const", value: false }))
		const ops = new Set(JSON.stringify(breaching.map((row) => row.breach)).match(/"op":"[a-z-]+"/g))
		for (const op of ["owned-species", "overlord", "naval-used"]) expect(ops.has(`"op":"${op}"`)).toBe(true)
		const context = COMMUNITY_SCOPES.own({ state, empire: 1 })
		expect(context.speciesViews.length).toBeGreaterThan(0)
		expect(context.overlord).toBeNull()
		expect(context.navalUsed).toBeGreaterThanOrEqual(0)
	})

	it("declares a crisis: the target and its subjects leave the community and the members go to war", () => {
		const row = RESOLUTIONS.row({ id: "declare-crisis" })!
		expect(row.targetRule).toBe("declare-crisis")
		expect(TARGETS.valid({ state, proposer: 0, rule: "declare-crisis", target: 0 })).toBe(false)
		expect(TARGETS.valid({ state, proposer: 0, rule: "declare-crisis", target: 2 })).toBe(true)
		ENACTMENT.enact({ state, row, target: 2 })
		CRISIS_DECLARATION.month({ state })
		expect(state.community.members).not.toContain(2)
		expect(state.community.council).not.toContain(2)
		expect(FLAGS.value({ state, empire: 2, flag: "declared_crisis" })).toBe(1)
		expect(TARGETS.valid({ state, proposer: 0, rule: "declare-crisis", target: 2 })).toBe(false)
		expect(TARGETS.valid({ state, proposer: 0, rule: "repeal-crisis", target: 2 })).toBe(true)
		expect(state.wars.active.some((war) => war.attackerGoal === "declared-crisis" && war.defender === 2)).toBe(true)
	})

	it("repeals a declared crisis: the flag goes and the war ends", () => {
		ENACTMENT.enact({ state, row: RESOLUTIONS.row({ id: "declare-crisis" })!, target: 2 })
		CRISIS_DECLARATION.month({ state })
		ENACTMENT.enact({ state, row: RESOLUTIONS.row({ id: "repeal-crisis" })!, target: 2 })
		CRISIS_DECLARATION.month({ state })
		expect(FLAGS.value({ state, empire: 2, flag: "declared_crisis" })).toBe(0)
		expect(state.wars.active.some((war) => war.attackerGoal === "declared-crisis")).toBe(false)
		void COMMUNITY
	})
})
