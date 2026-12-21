import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { AI_PRIORITY } from "@/model/starreach/ai/diplomacy/priority"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { RIVALRY } from "@/model/starreach/diplomacy/relations/rivalry"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { quietGame } from "@/test/starreach/fleets-fixture"

const CONSTANTS = TABLES.diplomacy().constants[0]
const SEED = "rivalry-1"

function borderOf({ state, holder, target }: { state: GameState; holder: number; target: number }): number {
	return OPINION.records({ state, holder, target }).find((record) => record.modifier === "friction")?.value ?? 0
}

function checkerboard({ state }: { state: GameState }): void {
	state.galaxy.systemOwner.fill(-1)
	const [a, b] = [state.galaxy.lanes[0]!, state.galaxy.lanes[1]!]
	state.galaxy.systemOwner[a] = 0
	state.galaxy.systemOwner[b] = 1
}

describe("rivalries, friction and AI priorities (M56)", () => {
	let state: GameState

	beforeEach(() => {
		state = quietGame({ seed: SEED, sources: [] })
		state.relations.personalities.fill("balanced")
	})

	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("gives every empire the base 3 rival slots from empire_base max_rivalries", () => {
		expect(RIVALRY.slots({ state, empire: 0 })).toBe(3)
		expect(CONSTANTS.maxRivalriesBase).toBe(3)
	})

	it("maps the animosity stance to max_rivalries 2 and border friction 1", () => {
		const stance = TABLES.policies().groups.flatMap((group) => group.options).find((option) => option.id === "diplo-stance-animosity")!
		expect(stance.modifiers).toEqual(expect.arrayContaining([{ key: "max-rivalries", value: 2 }, { key: "border-friction", value: 1 }]))
	})

	it("charges 5 friction per bordering system and 1 opinion per point, capped at 100 before multipliers", () => {
		checkerboard({ state })
		RELATIONS.meet({ state, a: 0, b: 1 })
		OPINION.month({ state })
		expect(borderOf({ state, holder: 0, target: 1 })).toBe(-CONSTANTS.frictionFromBorderingSystem)
		const lanes = state.galaxy.laneCount
		for (let lane = 0; lane < lanes; lane++) {
			state.galaxy.systemOwner[state.galaxy.lanes[2 * lane]!] = lane % 2
			state.galaxy.systemOwner[state.galaxy.lanes[2 * lane + 1]!] = (lane + 1) % 2
		}
		OPINION.month({ state })
		expect(borderOf({ state, holder: 0, target: 1 })).toBeGreaterThanOrEqual(-CONSTANTS.maxFriction)
	})

	it("scales friction by the holder's personality friction_modifier", () => {
		checkerboard({ state })
		RELATIONS.meet({ state, a: 0, b: 1 })
		state.relations.personalities[0] = "xenophobic-isolationists"
		OPINION.month({ state })
		expect(borderOf({ state, holder: 0, target: 1 })).toBe(-CONSTANTS.frictionFromBorderingSystem * 2)
	})

	it("starts with no priority, pays the cooldown before a change, and rolls Make friend at the base chance for a balanced empire at opinion 0", () => {
		RELATIONS.meet({ state, a: 0, b: 1 })
		expect(AI_PRIORITY.of({ state, holder: 0, target: 1 })).toBe("none")
		const chances = AI_PRIORITY.rollChances({ state, holder: 0, target: 1, opinion: 0 })
		expect(chances.friend).toBe(CONSTANTS.aiPriorityBaseFriendChance)
		AI_PRIORITY.set({ state, holder: 0, target: 1, priority: "rival" })
		state.day += CONSTANTS.aiPriorityChangeCooldown - 1
		AI_PRIORITY.review({ state, holder: 0, target: 1 })
		expect(AI_PRIORITY.of({ state, holder: 0, target: 1 })).toBe("rival")
	})

	it("removes the reconcile malus from Make rival when the other empire wants to be friends, and the hostility malus from Make friend when it wants rivalry", () => {
		RELATIONS.meet({ state, a: 0, b: 1 })
		state.relations.personalities[0] = "honorbound-warriors"
		const base = AI_PRIORITY.rollChances({ state, holder: 0, target: 1, opinion: -100 })
		AI_PRIORITY.set({ state, holder: 1, target: 0, priority: "friend" })
		const reconciled = AI_PRIORITY.rollChances({ state, holder: 0, target: 1, opinion: -100 })
		expect(base.rival - reconciled.rival).toBeCloseTo(Math.min(base.rival, CONSTANTS.aiPriorityReconcileRivalMalus), 6)
		AI_PRIORITY.set({ state, holder: 1, target: 0, priority: "rival" })
		const hostile = AI_PRIORITY.rollChances({ state, holder: 0, target: 1, opinion: -100 })
		expect(base.friend - hostile.friend).toBeCloseTo(Math.min(base.friend, CONSTANTS.aiPriorityHostilityFriendMalus), 6)
	})

	it("counts shared rivals minus rivals allied with the other empire as the political factor", () => {
		for (const other of [1, 2, 3]) RELATIONS.meet({ state, a: 0, b: other })
		RELATIONS.add({ state, kind: "rival", from: 0, to: 3 })
		RELATIONS.add({ state, kind: "rival", from: 1, to: 3 })
		expect(AI_PRIORITY.politicalFactors({ state, holder: 0, target: 1 })).toBe(1)
		RELATIONS.add({ state, kind: "defensive-pact", from: 3, to: 1 })
		expect(AI_PRIORITY.politicalFactors({ state, holder: 0, target: 1 })).toBe(0)
	})
})
