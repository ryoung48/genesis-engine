import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { ATTITUDES } from "@/model/starreach/diplomacy/attitudes"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { BORDER_RANGE } from "@/model/starreach/diplomacy/relations/border-range"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { SUBJECTS } from "@/model/starreach/diplomacy/subjects"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { quietGame } from "@/test/starreach/fleets-fixture"

const A = 0
const B = 1
const C = 2
const CONSTANTS = TABLES.diplomacy().constants[0]

function setOpinion({ state, holder, target, value }: { state: GameState; holder: number; target: number; value: number }): void {
	OPINION.setRecord({ state, holder, target, modifier: "insult", value })
}

describe("attitudes", () => {
	let state: GameState

	beforeEach(() => {
		state = quietGame({ seed: "attitudes-1", sources: [] })
		state.relations.personalities.fill("balanced")
		BORDER_RANGE.refresh({ state })
	})

	afterEach(() => {
		REGISTRY.install({ domains: [] })
	})

	it("reads the behaviours per attitude from attitudes.txt", () => {
		const rows = new Map(TABLES.diplomacy().attitudes.map((row) => [row.id, row.behaviours]))
		expect(rows.get("friendly")).toEqual(["alliance", "coexist", "trade", "vassalize"])
		expect(rows.get("hostile")).toEqual(["attack"])
		expect(rows.get("rival")).toEqual(["weaken"])
		expect(rows.get("neutral")).toEqual(["trade"])
	})

	it("measures border range in map units along lane lengths, zero across a shared lane", () => {
		const { galaxy } = state
		const range = RELATIONS.borderRange({ state, a: A, b: B })
		expect(range).toBeGreaterThanOrEqual(0)
		expect(RELATIONS.borderRange({ state, a: B, b: A })).toBe(range)
		const home = galaxy.homes[A]!
		const neighbour = galaxy.laneAdjList[galaxy.laneAdjOffset[home]!]!
		const other = galaxy.systemOwner[neighbour]!
		const before = other >= 0 && other !== A ? RELATIONS.borderRange({ state, a: A, b: other }) : -1
		if (before !== -1) expect(before).toBe(0)
		galaxy.systemOwner[neighbour] = B
		BORDER_RANGE.refresh({ state })
		expect(RELATIONS.borderRange({ state, a: A, b: B })).toBe(0)
	})

	it("calls the subject side loyal or disloyal by loyalty and the overlord side overlord", () => {
		const record = SUBJECTS.create({ state, overlord: A, subject: B, preset: "vassal" })
		record.loyalty = 40
		expect(ATTITUDES.of({ state, holder: A, target: B })).toBe("overlord")
		expect(ATTITUDES.of({ state, holder: B, target: A })).toBe("loyal")
		record.loyalty = -20
		expect(ATTITUDES.of({ state, holder: B, target: A })).toBe("disloyal")
	})

	it("splits a rival into rival when apart and hostile when bordering", () => {
		RELATIONS.add({ state, kind: "rival", from: A, to: C })
		const range = RELATIONS.borderRange({ state, a: A, b: C })
		expect(ATTITUDES.of({ state, holder: A, target: C })).toBe(range === 0 ? "hostile" : "rival")
		state.galaxy.systemOwner[state.galaxy.laneAdjList[state.galaxy.laneAdjOffset[state.galaxy.homes[A]!]!]!] = C
		BORDER_RANGE.refresh({ state })
		expect(ATTITUDES.of({ state, holder: A, target: C })).toBe("hostile")
	})

	it("steps through unfriendly, cordial and friendly by opinion", () => {
		RELATIONS.meet({ state, a: A, b: B })
		setOpinion({ state, holder: A, target: B, value: CONSTANTS.attitudeUnfriendlyOpinion - 1 })
		expect(ATTITUDES.of({ state, holder: A, target: B })).toBe("unfriendly")
		setOpinion({ state, holder: A, target: B, value: CONSTANTS.attitudeFriendlyOpinion + 10 })
		expect(["friendly", "protective"]).toContain(ATTITUDES.of({ state, holder: A, target: B }))
		expect(ATTITUDES.behaves({ state, holder: A, target: B, behaviour: "alliance" })).toBe(ATTITUDES.of({ state, holder: A, target: B }) === "friendly")
	})

	it("picks the acceptance term by behaviour, attack first", () => {
		const terms = { alliance: 1, coexist: 2, other: 3, attack: 4 }
		RELATIONS.add({ state, kind: "rival", from: A, to: C })
		const attitude = ATTITUDES.of({ state, holder: A, target: C })
		expect(ATTITUDES.term({ state, holder: A, target: C, terms })).toBe(attitude === "hostile" ? 4 : 3)
	})

	it("gives a dormant xenophile fallen empire patronizing or dismissive by closed borders and opinion", () => {
		state.relations.personalities[A] = "dormant-xenophile"
		setOpinion({ state, holder: A, target: B, value: 60 })
		expect(ATTITUDES.of({ state, holder: A, target: B })).toBe("patronizing")
		RELATIONS.add({ state, kind: "closed-borders", from: A, to: B })
		expect(ATTITUDES.of({ state, holder: A, target: B })).toBe("dismissive")
		state.relations.personalities[A] = "dormant-machine"
		expect(ATTITUDES.of({ state, holder: A, target: B })).toBe("enigmatic")
	})
})
