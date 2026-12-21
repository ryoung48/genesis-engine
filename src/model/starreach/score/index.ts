import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { DIPLOMATIC_WEIGHT } from "@/model/starreach/diplomacy/community/weight"
import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import { RELIC } from "@/model/starreach/relics"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import type { BaseRef, EmpireRef, KillsParams, LinkedRef, ScoreRow, StateRef, SystemRef, Tallies, TalliesRef } from "@/model/starreach/score/types"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"

const C = TABLES.score().constants[0]
const DAYS_PER_YEAR = PROGRESSION.DAYS_PER_YEAR
const HISTORY_YEARS = C.victoryYearMax

function eligible({ state, empire }: EmpireRef): boolean {
	return ACTOR_ROSTER.kindOf({ state, empire }) === "regular" && !state.wars.eliminated.includes(empire)
}

function tallies({ state }: TalliesRef): Tallies {
	const count = state.stockpiles.length
	const colonies = new Array<number>(count).fill(0)
	const systems = new Array<number>(count).fill(0)
	for (const colony of state.colonies) colonies[colony.empire]!++
	for (const owner of state.galaxy.systemOwner) if (owner >= 0) systems[owner]!++
	return { colonies, systems }
}

function own({ state, empire, tallies: counts }: BaseRef): ScoreRow {
	const economy = DIPLOMATIC_WEIGHT.economic({ state, empire }) * C.scoreEconomicPower
	const tech = DIPLOMATIC_WEIGHT.tech({ state, empire }) * C.scoreTechPower
	const fleet = DIPLOMATIC_WEIGHT.fleet({ state, empire }) * C.scoreMilitaryPower
	const pops = DIPLOMATIC_WEIGHT.pops({ state, empire }) * C.scorePops
	const colonies = counts.colonies[empire]! * C.scorePlanets
	const systems = counts.systems[empire]! * C.scoreSystems
	const crisis = (state.score.crisisKills[empire] ?? 0) * C.scoreCrisisKills
	const relics = RELIC.score({ state, empire })
	return { empire, economy, tech, fleet, pops, colonies, systems, subjects: 0, federation: 0, crisis, relics, total: economy + tech + fleet + pops + colonies + systems + crisis + relics }
}

function subjectsTerm({ state, empire, base }: LinkedRef): number {
	let total = 0
	for (const record of state.subjects) if (record.overlord === empire) total += base.get(record.subject) ?? 0
	return total * C.scoreSubjects
}

function federationTerm({ state, empire, base }: LinkedRef): number {
	const federation = FEDERATIONS.of({ state, empire })
	if (federation === undefined) return 0
	let total = 0
	for (const member of federation.members) if (member !== empire) total += base.get(member) ?? 0
	return total * C.scoreFederationMembers
}

function compute({ state }: StateRef): ScoreRow[] {
	const counts = tallies({ state })
	const rows: ScoreRow[] = []
	for (let empire = 0; empire < state.stockpiles.length; empire++) if (eligible({ state, empire })) rows.push(own({ state, empire, tallies: counts }))
	const base = new Map(rows.map((row) => [row.empire, row.total]))
	for (const row of rows) {
		row.subjects = subjectsTerm({ state, empire: row.empire, base })
		row.federation = federationTerm({ state, empire: row.empire, base })
		row.total += row.subjects + row.federation
	}
	return rows
}

function ranked({ state }: StateRef): ScoreRow[] {
	return [...state.score.latest].sort((a, b) => b.total - a.total || a.empire - b.empire)
}

function crisisState({ state }: StateRef): "none" | "active" | "defeated" {
	const { crisis } = state.actors
	if (crisis.empire < 0) return "none"
	return crisis.defeated ? "defeated" : "active"
}

function sample({ state }: StateRef): void {
	const rows = compute({ state })
	state.score.latest = rows
	const totals = new Array<number>(state.stockpiles.length).fill(0)
	for (const row of rows) totals[row.empire] = row.total
	state.score.history.push(totals)
	if (state.score.history.length > HISTORY_YEARS) state.score.history.shift()
	const years = state.day / DAYS_PER_YEAR
	const top = ranked({ state })[0]
	if (state.score.winner === null && years >= state.score.victoryYears && top !== undefined) {
		state.score.winner = { empire: top.empire, years, score: top.total, crisis: crisisState({ state }) }
	}
}

function year({ state }: StateRef): void {
	if (state.day % DAYS_PER_YEAR === 0) sample({ state })
}

function participants({ state, system }: SystemRef): number[] {
	const found = new Set<number>()
	for (const fleet of state.fleets.fleets) {
		if (fleet.system === system && fleet.travelLeft <= 0 && eligible({ state, empire: fleet.empire })) found.add(fleet.empire)
	}
	return [...found]
}

function kills({ state, destroyed }: KillsParams): void {
	if (destroyed.length === 0 || state.actors.crisis.empire < 0) return
	const cache = new Map<number, number[]>()
	for (const entry of destroyed) {
		if (entry.empire !== state.actors.crisis.empire) continue
		let credited = cache.get(entry.system)
		if (credited === undefined) {
			credited = participants({ state, system: entry.system })
			cache.set(entry.system, credited)
		}
		for (const empire of credited) state.score.crisisKills[empire] = (state.score.crisisKills[empire] ?? 0) + 1
	}
}

const registration: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [year],
	generationSteps: [],
}

export const SCORE = { registration, year, kills, ranked, tallies, HISTORY_YEARS }
