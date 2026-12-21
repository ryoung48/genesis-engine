import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, describe, expect, it } from "vitest"
import { COMMANDS } from "@/model/starreach/commands"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { SUCCESSION } from "@/model/starreach/leaders/succession"
import { COUNCIL } from "@/model/starreach/politics/council"
import { FACTIONS } from "@/model/starreach/politics/factions"
import { FACTION_DEMANDS } from "@/model/starreach/politics/factions/demands"
import { POP_ETHICS } from "@/model/starreach/politics/factions/ethics"
import { OFFERS } from "@/model/starreach/research/offers"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import { resetRegistry } from "@/test/starreach/economy-fixture"
import { quietGame, restore } from "@/test/starreach/fleets-fixture"

const SEED = "factions-1"
const STATS: Record<string, unknown> = {}
const CONSTANTS = TABLES.factions().constants[0]
const ROWS = TABLES.factions().factions
const UNITY_COST = CONSTANTS.promoteSuppressFactionUnityCost

let EMPIRE = 0

function game(): GameState {
	const state = quietGame({ seed: SEED, sources: [] })
	EMPIRE = state.empireTypes.findIndex((type, empire) => type.kind === "regular" && OFFERS.context({ state, empire }).authorityKind === "regular")
	state.stockpiles[EMPIRE]!.resources.unity = 5000
	return state
}

function share(state: GameState, ethic: string): number {
	const { byEthic, total } = POP_ETHICS.totals({ state, empire: EMPIRE })
	return (byEthic[ethic] ?? 0) / total
}

function formedRow(state: GameState) {
	FACTIONS.refresh({ state, empire: EMPIRE })
	return state.factions[EMPIRE]!.list
}

afterAll(() => {
	resetRegistry()
	mkdirSync("stats/starreach", { recursive: true })
	writeFileSync("stats/starreach/factions-smoke.json", JSON.stringify(STATS, null, 2))
})

describe("starreach factions", () => {
	it("a colony of one ethic with government attraction drifts toward it at 1 % a month", () => {
		const state = game()
		const ethic = state.governments[EMPIRE]!.ethics[0]!.replace("fanatic-", "")
		const colony = state.colonies.find((row) => row.empire === EMPIRE)!
		colony.stability.happiness = 0.9
		for (const group of colony.groups) group.ethic = ethic
		colony.groups = colony.groups.slice(0, 1)
		const before = share(state, ethic)
		expect(before).toBe(1)
		POP_ETHICS.drift({ state })
		const after = share(state, ethic)
		const weights = POP_ETHICS.attractions({ state, empire: EMPIRE, happiness: 0.9 })
		const sum = Object.values(weights).reduce((a, b) => a + b, 0)
		expect(after).toBeCloseTo(1 - CONSTANTS.ethicsDrift * (1 - weights[ethic]! / sum), 8)
		const other = Object.keys(weights).find((key) => key !== ethic && weights[key]! > 0)!
		colony.groups = [{ ...colony.groups[0]!, ethic: other, count: 100 }]
		const start = share(state, ethic)
		POP_ETHICS.drift({ state })
		expect(share(state, ethic)).toBeGreaterThan(start)
		expect(share(state, ethic) - start).toBeLessThan(CONSTANTS.ethicsDrift)
		STATS.drift = { before, after, weights }
	})

	it("a faction needs 500 potential members and 3 % of the pops, forms one per 180 days, and survives 180 days below that", () => {
		const state = game()
		const colony = state.colonies.find((row) => row.empire === EMPIRE)!
		const ethic = POP_ETHICS.ETHICS[0]!
		const other = POP_ETHICS.ETHICS[1]!
		const split = (main: number, rest: number) => {
			colony.groups = [
				{ ...colony.groups[0]!, ethic, count: main },
				{ ...colony.groups[0]!, ethic: other, count: rest },
			]
		}
		const present = (id: string) => formedRow(state).some((record) => record.id === id)
		const home = ROWS.find((row) => row.ethic === ethic)!
		const otherRow = ROWS.find((row) => row.ethic === other)!
		split(10000, 0)
		expect(present(home.id)).toBe(true)
		split(9800, 200)
		expect(present(otherRow.id)).toBe(false)
		split(9400, 600)
		expect(present(otherRow.id)).toBe(false)
		state.day += CONSTANTS.popFactionCreationCooldown
		expect(present(otherRow.id)).toBe(true)
		split(9900, 100)
		expect(present(otherRow.id)).toBe(true)
		state.day += CONSTANTS.popFactionDestructionDelay
		expect(present(otherRow.id)).toBe(false)
		STATS.thresholds = { min: CONSTANTS.popFactionMinPotentialMembers, fraction: CONSTANTS.popFactionMinPotentialMembersFraction }
	})

	it("a faction of 1000 member pops at approval 1.0 yields 1.0 unity and no research a month, and 3.0 trade instead under media conglomerate", () => {
		const state = game()
		const row = ROWS.find((entry) => entry.id === "technologist")!
		state.day = CONSTANTS.gameStartDays
		state.governments[EMPIRE]!.civics = state.governments[EMPIRE]!.civics.filter((civic) => civic !== "media-conglomerate")
		state.factions[EMPIRE]!.list = [{ id: row.id, ethic: row.ethic, pops: 1000, support: 1, share: 1, approval: 1, leader: -1 }]
		FACTIONS.income({ state, empire: EMPIRE, list: state.factions[EMPIRE]!.list })
		const income = state.stockpiles[EMPIRE]!.factionIncome
		const mult = 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } })["faction-output"] ?? 0)
		expect(income.unity).toBeCloseTo((100 / CONSTANTS.outputPopsUnit) * mult, 8)
		expect(income.physics + income.society + income.engineering).toBe(0)
		state.governments[EMPIRE]!.civics.push("media-conglomerate")
		FACTIONS.income({ state, empire: EMPIRE, list: state.factions[EMPIRE]!.list })
		expect(state.stockpiles[EMPIRE]!.factionIncome.trade).toBeCloseTo((100 / CONSTANTS.outputPopsUnit) * mult * CONSTANTS.mediaConglomerateMultiplier, 8)
		expect(state.stockpiles[EMPIRE]!.factionIncome.unity).toBe(0)
		state.governments[EMPIRE]!.civics = state.governments[EMPIRE]!.civics.filter((civic) => civic !== "media-conglomerate")
		state.day = 0
		FACTIONS.income({ state, empire: EMPIRE, list: state.factions[EMPIRE]!.list })
		expect(state.stockpiles[EMPIRE]!.factionIncome.unity).toBeCloseTo((100 / CONSTANTS.outputPopsUnit) * (mult + CONSTANTS.gameStartOutput), 8)
		STATS.output = { income }
	})

	it("promoting costs 1000 unity and doubles the ethic's attraction, a second promoted faction of the same ethic is rejected, suppressing lowers approval by 0.5", () => {
		const state = game()
		const colony = state.colonies.find((row) => row.empire === EMPIRE)!
		const dual = ROWS.filter((row) => ROWS.filter((other) => other.ethic === row.ethic).length > 1)[0]!
		colony.groups = [{ ...colony.groups[0]!, ethic: dual.ethic, count: 10000 }]
		const factions = ROWS.filter((row) => row.ethic === dual.ethic)
		formedRow(state)
		state.day += CONSTANTS.popFactionCreationCooldown
		formedRow(state)
		const first = factions[0]!.id
		const second = factions[1]!.id
		const unity = state.stockpiles[EMPIRE]!.resources.unity
		const base = POP_ETHICS.attractions({ state, empire: EMPIRE, happiness: 0.5 })[dual.ethic]!
		expect(COMMANDS.apply({ state, command: { kind: "promote-faction", empire: EMPIRE, faction: first } }).accepted).toBe(true)
		expect(state.stockpiles[EMPIRE]!.resources.unity).toBe(unity - UNITY_COST)
		expect(POP_ETHICS.attractions({ state, empire: EMPIRE, happiness: 0.5 })[dual.ethic]).toBe(base + CONSTANTS.promotedAttraction)
		expect(COMMANDS.apply({ state, command: { kind: "promote-faction", empire: EMPIRE, faction: second } })).toEqual({ accepted: false, reason: "ethic-promoted" })
		expect(COMMANDS.apply({ state, command: { kind: "suppress-faction", empire: EMPIRE, faction: second } }).accepted).toBe(true)
		const suppressed = formedRow(state).find((record) => record.id === second)!.approval
		state.factions[EMPIRE]!.suppressed = []
		const free = formedRow(state).find((record) => record.id === second)!.approval
		expect(free).toBeGreaterThan(CONSTANTS.suppressedApproval * -1)
		expect(free - suppressed).toBeCloseTo(-CONSTANTS.suppressedApproval, 8)
	})

	it("a ruler of the faction's ethic adds 0.15 approval and one of the opposed ethic subtracts 0.30", () => {
		const state = game()
		const full = ROWS.find((entry) => entry.id === "technologist")!
		const row = { ...full, demands: full.demands.filter((demand) => demand.id.startsWith("ruler")) }
		const ruler = state.leaders[EMPIRE]!.roster.find((leader) => leader.isRuler)!
		const approval = (ethic: string): number => {
			ruler.ethic = ethic
			const context = OFFERS.context({ state, empire: EMPIRE })
			return FACTION_DEMANDS.approval({ state, empire: EMPIRE, row, context: { ...context, rulerEthic: ethic }, suppressed: false })
		}
		const opposed = POP_ETHICS.ETHICS.find((ethic) => POP_ETHICS.opposes({ left: ethic, right: row.ethic }))!
		const neutral = POP_ETHICS.ETHICS.find((ethic) => ethic !== row.ethic && ethic !== opposed)!
		const same = approval(row.ethic)
		const other = approval(neutral)
		const against = approval(opposed)
		for (const value of [same, other, against]) {
			expect(value).toBeGreaterThan(0)
			expect(value).toBeLessThan(1)
		}
		expect(same - other).toBeCloseTo(0.15, 8)
		expect(against - other).toBeCloseTo(-0.3, 8)
		STATS.ruler = { same, other, against }
	})

	it("councilor effects scale with level", () => {
		const state = game()
		const seat = COUNCIL.seats({ state, empire: EMPIRE })[0]!
		const leader = state.leaders[EMPIRE]!.roster.find((entry) => !entry.isRuler && !entry.isHeir && seat.classes.includes(entry.class))!
		leader.assignment = { kind: "none" }
		expect(COMMANDS.apply({ state, command: { kind: "assign-councilor", empire: EMPIRE, leader: leader.id, position: seat.id } }).accepted).toBe(true)
		expect(COUNCIL.holder({ state, empire: EMPIRE, position: seat.id })?.id).toBe(leader.id)
		const progress = (level: number): number => {
			leader.level = level
			return COUNCIL.monthlyProgress({ state, empire: EMPIRE })
		}
		const gain = (level: number): Record<string, number> => {
			leader.level = level
			return MODIFIERS.of({ state, scope: { kind: "empire", empire: EMPIRE } }) as Record<string, number>
		}
		const rowMods = TABLES.sumModifiers(seat.modifiers) as Record<string, number>
		const low = gain(1)
		const high = gain(5)
		const keys = Object.keys(rowMods).filter((key) => rowMods[key] !== 0)
		expect(keys.length).toBeGreaterThan(0)
		for (const key of keys) expect(high[key]! - low[key]!).toBeCloseTo(4 * rowMods[key]!, 8)
		const delta = progress(5) - progress(1)
		expect(delta).toBeCloseTo(4 * TABLES.council().constants[0].councilAgendaCouncilorProgressPerSkill, 8)
		const copy = restore(state)
		expect(copy.council).toEqual(state.council)
		expect(copy.factions).toEqual(state.factions)
	})

	it("a democratic election draws only faction leaders when there are 4 or more, weighted by support", () => {
		const state = game()
		const roster = state.leaders[EMPIRE]!.roster
		const minimum = TABLES.leaderClasses().constants[0].minElectionCandidates
		while (roster.filter((leader) => !leader.isHeir).length < minimum + 2) {
			roster.push({ ...roster.find((leader) => !leader.isRuler && !leader.isHeir)!, id: 1000 + roster.length })
		}
		const leaders = roster.filter((leader) => !leader.isHeir && !leader.isRuler).slice(0, minimum)
		state.factions[EMPIRE]!.list = leaders.map((leader, index) => ({
			id: ROWS[index]!.id,
			ethic: ROWS[index]!.ethic,
			pops: 10,
			support: 0.1 * (index + 1),
			share: 1,
			approval: 0.5,
			leader: leader.id,
		}))
		const incumbent = roster.find((leader) => leader.isRuler)
		const pool = SUCCESSION.candidates({ state, empire: EMPIRE, incumbent })
		expect(pool.map((entry) => entry.leader.id).sort()).toEqual(leaders.map((leader) => leader.id).sort())
		for (const entry of pool) {
			const record = state.factions[EMPIRE]!.list.find((faction) => faction.leader === entry.leader.id)!
			expect(entry.support).toBe(record.support)
			expect(SUCCESSION.electionWeight(entry)).toBeCloseTo(record.support * 1.1 ** entry.leader.level, 8)
		}
		state.factions[EMPIRE]!.list = state.factions[EMPIRE]!.list.slice(0, 1)
		const fewer = SUCCESSION.candidates({ state, empire: EMPIRE, incumbent })
		expect(fewer.length).toBeGreaterThan(1)
	})
})
