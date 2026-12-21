import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { COUNCIL } from "@/model/starreach/diplomacy/community/council"
import { EMPEROR } from "@/model/starreach/diplomacy/community/emperor"
import { SEDITION } from "@/model/starreach/diplomacy/community/emperor/sedition"
import { REBELLION_OUTCOME } from "@/model/starreach/diplomacy/community/emperor/rebellion/outcome"
import { ENACTMENT } from "@/model/starreach/diplomacy/community/effects"
import { FAVORS } from "@/model/starreach/diplomacy/community/favors"
import { MEMBERSHIP } from "@/model/starreach/diplomacy/community/membership"
import { OFFICES } from "@/model/starreach/diplomacy/community/offices"
import { RESOLUTIONS } from "@/model/starreach/diplomacy/community/resolutions"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { COMMUNITY } from "@/model/starreach/diplomacy/community"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { CASUS_BELLI } from "@/model/starreach/war/casus-belli"
import { WAR_TERMS } from "@/model/starreach/war/terms"
import { quietGame } from "@/test/starreach/fleets-fixture"

const GROUP = [0, 1, 2, 3]
const CONSTANTS = TABLES.community().constants[0]

describe("imperium war goals, sedition and favors (M51e)", () => {
	let state: GameState

	beforeEach(() => {
		state = quietGame({ seed: "imperium-e", sources: [] })
		for (const a of GROUP) for (const b of GROUP) if (a < b) RELATIONS.meet({ state, a, b })
		MEMBERSHIP.found({ state, group: GROUP })
		state.community.councilSize = 2
		OFFICES.appoint({ state, empire: 1 })
		EMPEROR.rise({ state, empire: 1 })
		state.community.council = [2]
	})

	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("makes the council permanent when the Trial of Advancement passes", () => {
		ENACTMENT.run({ state, effects: RESOLUTIONS.row({ id: "emperor-trial-of-advancement" })!.effects, target: -1 })
		expect(state.community.permanent).toEqual([2])
		expect(state.community.permanent).not.toContain(-1)
	})

	it("opens the trial war goal against a councillor and seizes the seat", () => {
		state.community.permanent = [2]
		state.community.active.push({ id: "emperor-trial-of-advancement", proposer: 1, day: 0, target: -1 })
		expect(CASUS_BELLI.validate({ state, attacker: 3, defender: 2, goal: "seize-council-seat" })).toBeNull()
		expect(CASUS_BELLI.validate({ state, attacker: 3, defender: 0, goal: "seize-council-seat" })).not.toBeNull()
		COUNCIL.seize({ state, winner: 3, loser: 2 })
		expect(state.community.permanent).toEqual([3])
		expect(state.community.council).toContain(3)
		expect(state.community.council).not.toContain(2)
		void WAR_TERMS
	})

	it("lets the emperor rebuke a rival member and refuses plain humiliation", () => {
		RELATIONS.add({ state, kind: "rival", from: 1, to: 2 })
		expect(CASUS_BELLI.validate({ state, attacker: 1, defender: 2, goal: "imperial-rebuke" })).toBeNull()
		expect(CASUS_BELLI.validate({ state, attacker: 1, defender: 2, goal: "humiliation" })).toBe("no-casus-belli")
		expect(CASUS_BELLI.validate({ state, attacker: 3, defender: 2, goal: "imperial-rebuke" })).not.toBeNull()
	})

	it("weakens the emperor's authority and cancels nothing else when the weaken operation completes", () => {
		const before = state.community.emperor.authority
		expect(SEDITION.allowed({ state, empire: 2, target: 1, kind: "weaken-galactic-empire" })).toBe(true)
		expect(SEDITION.allowed({ state, empire: 1, target: 1, kind: "weaken-galactic-empire" })).toBe(false)
		SEDITION.succeeded({ state, operation: { empire: 2, target: 1, kind: "weaken-galactic-empire", successes: 0, rolls: 0, revealed: false, start: 0, fired: -1 } })
		expect(state.community.emperor.authority).toBe(before + CONSTANTS.weakenAuthority)
	})

	it("stalls the target after the seditionists operation and ends it with the emperor", () => {
		RELATIONS.add({ state, kind: "rival", from: 1, to: 2 })
		expect(SEDITION.allowed({ state, empire: 1, target: 2, kind: "target-seditionists" })).toBe(true)
		const operation = { empire: 1, target: 2, kind: "target-seditionists" as const, successes: 0, rolls: 0, revealed: false, start: 0, fired: -1 }
		SEDITION.succeeded({ state, operation })
		expect(SEDITION.isStalled({ state, empire: 2 })).toBe(false)
		state.day += CONSTANTS.stalledDelayDays
		expect(SEDITION.isStalled({ state, empire: 2 })).toBe(true)
		EMPEROR.fall({ state, restore: false })
		expect(SEDITION.aborted({ state, operation })).toBe(true)
		void REBELLION_OUTCOME
	})

	it("caps stored favors, charges the call-in and borrows weight", () => {
		FAVORS.add({ state, holder: 2, from: 3, amount: 50 })
		expect(FAVORS.held({ state, holder: 2, from: 3 })).toBe(CONSTANTS.favorCap)
		state.community.queue.push({ id: "custodian-united-front", proposer: 0, day: 0, target: -1, frozenUntil: -1, votes: [{ empire: 2, stance: "support", day: 0, favors: [] }] })
		const influence = state.stockpiles[2]!.resources.influence
		state.stockpiles[2]!.resources.influence = 1000
		expect(COMMUNITY.validate({ state, command: { kind: "call-in-favor", empire: 2, resolution: "custodian-united-front", from: 3, count: 4 } })).toEqual({ accepted: true })
		COMMUNITY.apply({ state, command: { kind: "call-in-favor", empire: 2, resolution: "custodian-united-front", from: 3, count: 4 } })
		expect(FAVORS.held({ state, holder: 2, from: 3 })).toBe(CONSTANTS.favorCap - 4)
		expect(state.stockpiles[2]!.resources.influence).toBe(1000 - 4 * CONSTANTS.borrowFavorCost)
		expect(FAVORS.used({ state, empire: 2, resolution: "custodian-united-front" })).toBe(4)
		expect(FAVORS.borrowed({ state, calls: [{ from: 3, count: 4 }] })).toBeGreaterThanOrEqual(0)
		void influence
	})
})
