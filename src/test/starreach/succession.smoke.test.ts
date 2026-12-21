import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest"
import { LEADERS } from "@/model/starreach/leaders"
import { SUCCESSION } from "@/model/starreach/leaders/succession"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { REGISTRY } from "@/model/starreach/tick/registry"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"
import { resetRegistry } from "@/test/starreach/economy-fixture"

const SEED = "succession-1"
const EMPIRE = 0
const TERM_DAYS = 3600
const TRIALS = 3000
const ELECTION_WINDOW_DAYS = 180
const CAP = 4

let base: ArrayBuffer

function installBare(): void {
	REGISTRY.install({ domains: Object.values(REGISTRY.REGISTRATIONS).map((domain): DomainRegistration => ({ ...domain, aiSteps: [], modifierSources: [] })) })
}

function withAuthority(authority: string): GameState {
	const state = STATE.deserialize(base.slice(0))
	const government = state.governments[EMPIRE]!
	government.authority = authority
	for (const leaders of state.leaders) leaders.poolRefreshDay = Number.POSITIVE_INFINITY
	const leaders = state.leaders[EMPIRE]!
	leaders.roster = leaders.roster.filter((leader) => !leader.isHeir)
	government.heirId = -1
	const ruler = leaders.roster.find((leader) => leader.isRuler)!
	government.rulerId = ruler.id
	government.termEndsDay = SUCCESSION.kind({ authority }) === "election" ? TERM_DAYS : -1
	if (SUCCESSION.kind({ authority }) === "heir") SUCCESSION.ensureHeir({ state, empire: EMPIRE, rng: STATE.rng({ state }) })
	return state
}

function officials(state: GameState) {
	return state.leaders[EMPIRE]!.roster.filter((leader) => leader.class === "official")
}

function addOfficial(state: GameState, level: number) {
	const leaders = state.leaders[EMPIRE]!
	const template = officials(state).find((leader) => !leader.isRuler)!
	const leader = { ...template, id: leaders.nextId++, level, assignment: { kind: "none" } as const, isRuler: false, isHeir: false }
	leaders.roster.push(leader)
	return leader
}

function expectOneRuler(state: GameState): void {
	for (const [empire, leaders] of state.leaders.entries()) {
		const rulers = leaders.roster.filter((leader) => leader.isRuler)
		expect(rulers).toHaveLength(1)
		expect(state.governments[empire]!.rulerId).toBe(rulers[0]!.id)
	}
}

function kill(state: GameState, leaderId: number): void {
	const leader = state.leaders[EMPIRE]!.roster.find((entry) => entry.id === leaderId)!
	leader.birthDay = state.day - 2000 * 360
}

beforeAll(() => {
	installBare()
	base = STATE.serialize(STARREACH_GENERATION.create({ seed: SEED, shape: "spiral_2" }))
})

afterEach(installBare)

afterAll(resetRegistry)

describe("rulers and succession", () => {
	it("maps authorities to succession rules", () => {
		expect(SUCCESSION.kind({ authority: "elected" })).toBe("election")
		expect(SUCCESSION.kind({ authority: "council" })).toBe("election")
		expect(SUCCESSION.kind({ authority: "corporate" })).toBe("election")
		expect(SUCCESSION.kind({ authority: "autocrat" })).toBe("life")
		expect(SUCCESSION.kind({ authority: "hive" })).toBe("life")
		expect(SUCCESSION.kind({ authority: "machine-mind" })).toBe("life")
		expect(SUCCESSION.kind({ authority: "dynastic" })).toBe("heir")
	})

	it("seeds every empire with one ruler, a heir only under a dynasty, and a term only under elections", () => {
		const state = STATE.deserialize(base.slice(0))
		expectOneRuler(state)
		state.governments.forEach((government, empire) => {
			const kind = SUCCESSION.kind({ authority: government.authority })
			const roster = state.leaders[empire]!.roster
			expect(roster.some((leader) => leader.isHeir)).toBe(kind === "heir")
			expect(government.heirId >= 0).toBe(kind === "heir")
			expect(government.termEndsDay > 0).toBe(kind === "election")
		})
	})

	it("holds a democratic election at year 10 and weights candidates by 1.1 to the level", () => {
		const state = withAuthority("elected")
		const low = officials(state).find((leader) => !leader.isRuler)!
		low.level = 1
		const ruler = officials(state).find((leader) => leader.isRuler)!
		ruler.level = 5
		const high = addOfficial(state, 10)
		state.day = TERM_DAYS - 1
		LEADERS.month({ state })
		expect(state.governments[EMPIRE]!.termEndsDay).toBe(TERM_DAYS)
		state.day = TERM_DAYS
		LEADERS.month({ state })
		expect(state.governments[EMPIRE]!.termEndsDay).toBe(2 * TERM_DAYS + ELECTION_WINDOW_DAYS)
		expectOneRuler(state)
		const wins = new Map<number, number>()
		for (let trial = 0; trial < TRIALS; trial++) {
			state.governments[EMPIRE]!.termEndsDay = state.day
			SUCCESSION.termEnded({ state, empire: EMPIRE, rng: STATE.rng({ state }) })
			const winner = state.governments[EMPIRE]!.rulerId
			wins.set(winner, (wins.get(winner) ?? 0) + 1)
		}
		const weights = new Map([[low.id, 1.1], [ruler.id, 1.1 ** 5], [high.id, 1.1 ** 10]])
		const total = [...weights.values()].reduce((sum, weight) => sum + weight, 0)
		for (const [id, weight] of weights) {
			const expected = (weight / total) * TRIALS
			expect(Math.abs((wins.get(id) ?? 0) - expected)).toBeLessThan(5 * Math.sqrt(expected))
		}
		expectOneRuler(state)
	})

	it("sets the next election one term after a ruler dies, without the 180 day window an election adds", () => {
		const state = withAuthority("elected")
		state.day = 1000
		kill(state, state.governments[EMPIRE]!.rulerId)
		LEADERS.month({ state })
		expect(state.governments[EMPIRE]!.termEndsDay).toBe(state.day + TERM_DAYS)
		expectOneRuler(state)
	})

	it("gives independent candidates 0.20 support, every candidate at least 0.05, and caps an oligarchy at 4 candidates", () => {
		const council = withAuthority("council")
		const roster = officials(council)
		for (let extra = 0; extra < 8; extra++) addOfficial(council, 1 + extra)
		const incumbent = roster.find((leader) => leader.isRuler) ?? null
		council.factions[EMPIRE]!.list = []
		const bare = SUCCESSION.candidates({ state: council, empire: EMPIRE, incumbent })
		expect(bare).toHaveLength(CAP)
		for (const entry of bare) expect(entry.support).toBe(0.2)
		const wide = withAuthority("elected")
		for (let extra = 0; extra < 8; extra++) addOfficial(wide, 1 + extra)
		wide.factions[EMPIRE]!.list = []
		expect(SUCCESSION.candidates({ state: wide, empire: EMPIRE, incumbent: null }).length).toBeGreaterThanOrEqual(CAP)
		const weak = withAuthority("council")
		const leaders = officials(weak).filter((leader) => !leader.isRuler)
		for (let extra = 0; extra < 8; extra++) addOfficial(weak, 1)
		const nominated = officials(weak).filter((leader) => !leader.isRuler).slice(0, 6)
		weak.factions[EMPIRE]!.list = nominated.map((leader, index) => ({ id: `f${index}`, ethic: "", pops: 1, support: index === 0 ? 0.01 : 0.1 * (index + 1), share: 1, approval: 0.5, leader: leader.id }))
		const pool = SUCCESSION.candidates({ state: weak, empire: EMPIRE, incumbent: null })
		expect(pool).toHaveLength(CAP)
		pool.forEach((entry, index) => expect(entry.support).toBeCloseTo([0.6, 0.5, 0.4, 0.3][index]!, 10))
		weak.factions[EMPIRE]!.list = nominated.slice(0, 1).map((leader) => ({ id: "f", ethic: "", pops: 1, support: 0.01, share: 1, approval: 0.5, leader: leader.id }))
		const floored = SUCCESSION.candidates({ state: weak, empire: EMPIRE, incumbent: null })
		expect(floored.find((entry) => entry.leader.id === nominated[0]!.id)?.support).toBe(0.05)
		expect(leaders.length).toBeGreaterThan(0)
	})

	it("bars an outgoing ruler from re-election under an oligarchy", () => {
		const state = withAuthority("council")
		addOfficial(state, 3)
		const incumbent = state.governments[EMPIRE]!.rulerId
		for (let trial = 0; trial < 50; trial++) {
			state.governments[EMPIRE]!.termEndsDay = state.day
			const outgoing = state.governments[EMPIRE]!.rulerId
			SUCCESSION.termEnded({ state, empire: EMPIRE, rng: STATE.rng({ state }) })
			expect(state.governments[EMPIRE]!.rulerId).not.toBe(outgoing)
		}
		expect(incumbent).toBeGreaterThanOrEqual(0)
		expect(state.governments[EMPIRE]!.termEndsDay).toBe(state.day + 20 * 360 + ELECTION_WINDOW_DAYS)
	})

	it("keeps an outgoing ruler as a counted official and still allows recruiting above the cap", () => {
		const state = withAuthority("council")
		const incumbent = officials(state).find((leader) => leader.isRuler)!
		const cap = LEADERS.capOf({ state, empire: EMPIRE, class: "official" })
		while (LEADERS.counted({ state, empire: EMPIRE, class: "official" }) < cap) addOfficial(state, 1)
		state.stockpiles[EMPIRE]!.resources.unity = 100000
		state.governments[EMPIRE]!.termEndsDay = state.day
		SUCCESSION.termEnded({ state, empire: EMPIRE, rng: STATE.rng({ state }) })
		expect(incumbent.isRuler).toBe(false)
		expect(LEADERS.counted({ state, empire: EMPIRE, class: "official" })).toBeGreaterThanOrEqual(cap)
		expect(LEADERS.validate({ state, command: { kind: "recruit-leader", empire: EMPIRE, class: "official", candidateIndex: 0 } })).toEqual({ accepted: true })
	})

	it("installs the highest-level official when a dictatorial ruler dies", () => {
		const state = withAuthority("autocrat")
		const lower = addOfficial(state, 2)
		const best = addOfficial(state, 6)
		const oldRuler = state.governments[EMPIRE]!.rulerId
		kill(state, oldRuler)
		LEADERS.month({ state })
		expect(state.leaders[EMPIRE]!.roster.some((leader) => leader.id === oldRuler)).toBe(false)
		expect(state.governments[EMPIRE]!.rulerId).toBe(best.id)
		expect(lower.isRuler).toBe(false)
		expect(state.governments[EMPIRE]!.termEndsDay).toBe(-1)
		expectOneRuler(state)
	})

	it("installs the heir when an imperial ruler dies and creates a new heir", () => {
		const state = withAuthority("dynastic")
		const heirId = state.governments[EMPIRE]!.heirId
		expect(heirId).toBeGreaterThanOrEqual(0)
		const oldRuler = state.governments[EMPIRE]!.rulerId
		kill(state, oldRuler)
		LEADERS.month({ state })
		expect(state.governments[EMPIRE]!.rulerId).toBe(heirId)
		const heirs = state.leaders[EMPIRE]!.roster.filter((leader) => leader.isHeir)
		expect(heirs).toHaveLength(1)
		expect(heirs[0]!.id).not.toBe(heirId)
		expect(state.governments[EMPIRE]!.heirId).toBe(heirs[0]!.id)
		const age = (state.day - heirs[0]!.birthDay) / 360
		expect(age).toBeGreaterThanOrEqual(18)
		expect(age).toBeLessThanOrEqual(26)
		expectOneRuler(state)
	})

	it("replaces a dead heir", () => {
		const state = withAuthority("dynastic")
		const heirId = state.governments[EMPIRE]!.heirId
		kill(state, heirId)
		LEADERS.month({ state })
		const heirs = state.leaders[EMPIRE]!.roster.filter((leader) => leader.isHeir)
		expect(heirs).toHaveLength(1)
		expect(heirs[0]!.id).not.toBe(heirId)
	})

	it("generates a ruler when no official is left", () => {
		const state = withAuthority("autocrat")
		state.leaders[EMPIRE]!.roster = state.leaders[EMPIRE]!.roster.filter((leader) => leader.isRuler || leader.class !== "official")
		kill(state, state.governments[EMPIRE]!.rulerId)
		LEADERS.month({ state })
		expectOneRuler(state)
		expect(state.leaders[EMPIRE]!.roster.find((leader) => leader.isRuler)!.level).toBe(1)
	})
})
