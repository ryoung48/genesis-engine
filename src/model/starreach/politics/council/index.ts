import { CONDITIONS } from "@/model/starreach/conditions"
import { GOVERNMENT } from "@/model/starreach/government"
import { FLAGS } from "@/model/starreach/flags"
import { GRANTS } from "@/model/starreach/grants"
import { LEADER_EFFECTS } from "@/model/starreach/leaders/effects"
import type { Leader } from "@/model/starreach/leaders/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { COUNCIL_COHESION } from "@/model/starreach/politics/council/cohesion"
import { COUNCIL_NODES } from "@/model/starreach/politics/council/nodes"
import type {
	CouncilParams,
	CouncilResult,
	EmpireCouncil,
	EmpireRef,
	LaunchParams,
	SeatModsParams,
	SeatRef,
} from "@/model/starreach/politics/council/types"
import { RESEARCH } from "@/model/starreach/research"
import { OFFERS } from "@/model/starreach/research/offers"
import { TABLES } from "@/model/starreach/tables"
import type { AgendaRow, CouncilSeatRow } from "@/model/starreach/tables/types"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.council()
const CONSTANTS = TABLE.constants[0]
const SEATS = new Map(TABLE.councilors.map((row) => [row.id, row]))
const AGENDAS = new Map(TABLE.agendas.map((row) => [row.id, row]))
const RULERS = new Map(TABLE.rulers.map((row) => [row.id, TABLES.sumModifiers(row.modifiers)]))
const SEAT_EFFECTS = new Map(TABLE.councilors.map((row) => [row.id, TABLES.sumModifiers(row.modifiers)]))
const AGENDA_ACTIVE = new Map(TABLE.agendas.map((row) => [row.id, TABLES.sumModifiers(row.active)]))
const AGENDA_FINISH = new Map(TABLE.agendas.map((row) => [row.id, TABLES.sumModifiers(row.finish)]))
const CIVIC_OP = "has-valid-civic"

function empty(): EmpireCouncil {
	return { cohesion: 0, agenda: "", progress: 0, cooldowns: {}, active: [] }
}

function needsCivic(row: CouncilSeatRow): boolean {
	return JSON.stringify(row.possible).includes(CIVIC_OP)
}

function seats({ state, empire }: EmpireRef): CouncilSeatRow[] {
	const context = OFFERS.context({ state, empire })
	const open = TABLE.councilors.filter((row) => CONDITIONS.evaluate({ predicate: row.possible, context }))
	const capped = open.filter((row) => !row.extra)
	return [...open.filter((row) => row.extra), ...[...capped.filter((row) => !needsCivic(row)), ...capped.filter(needsCivic)].slice(0, CONSTANTS.councilSeats)]
}

function councilors({ state, empire }: EmpireRef): Leader[] {
	return (state.leaders[empire]?.roster ?? []).filter((leader) => leader.council !== "")
}

function holder({ state, empire, position }: SeatRef): Leader | undefined {
	return councilors({ state, empire }).find((leader) => leader.council === position)
}

function seatMods({ state, empire, leader, row, bonus }: SeatModsParams): ModifierSet {
	const own = SEAT_EFFECTS.get(row.id) ?? {}
	const scaled: Record<string, number> = {}
	for (const [key, value] of Object.entries(own)) scaled[key] = value * (leader.level + bonus)
	return MODIFIERS.merge({ sets: [scaled as ModifierSet, LEADER_EFFECTS.councilMods({ state, empire, leader })] })
}

function agendas({ state, empire }: EmpireRef): AgendaRow[] {
	const context = OFFERS.context({ state, empire })
	const cooldowns = state.council[empire]!.cooldowns
	return TABLE.agendas.filter(
		(row) =>
			CONDITIONS.evaluate({ predicate: row.potential, context }) &&
			CONDITIONS.evaluate({ predicate: row.allow, context }) &&
			(cooldowns[row.id] ?? 0) <= state.day,
	)
}

function validate({ state, command }: CouncilParams): CouncilResult {
	const council = state.council[command.empire]
	if (council === undefined) return { accepted: false, reason: "invalid-empire" }
	const { empire } = command
	if (command.kind === "set-agenda") {
		const row = AGENDAS.get(command.agenda)
		if (row === undefined) return { accepted: false, reason: "unknown-agenda" }
		if (council.agenda === row.id) return { accepted: false, reason: "agenda-current" }
		if ((council.cooldowns[row.id] ?? 0) > state.day) return { accepted: false, reason: "agenda-cooldown" }
		return agendas({ state, empire }).includes(row) ? { accepted: true } : { accepted: false, reason: "agenda-unavailable" }
	}
	const leader = state.leaders[empire]!.roster.find((entry) => entry.id === command.leader)
	if (leader === undefined) return { accepted: false, reason: "unknown-leader" }
	if (command.kind === "release-councilor") {
		if (leader.isNode) return { accepted: false, reason: "ruler-locked" }
		return leader.council !== "" ? { accepted: true } : { accepted: false, reason: "not-councilor" }
	}
	if (leader.isRuler || leader.isHeir || leader.isNode) return { accepted: false, reason: "ruler-locked" }
	const row = seats({ state, empire }).find((entry) => entry.id === command.position)
	if (row === undefined) return { accepted: false, reason: "unknown-seat" }
	if (!row.classes.includes(leader.class)) return { accepted: false, reason: "wrong-class" }
	const sitting = holder({ state, empire, position: row.id })
	return sitting !== undefined && sitting.id !== leader.id ? { accepted: false, reason: "seat-taken" } : { accepted: true }
}

function apply({ state, command }: CouncilParams): void {
	const council = state.council[command.empire]!
	if (command.kind === "set-agenda") {
		council.agenda = command.agenda
		council.progress = 0
		return
	}
	const leader = state.leaders[command.empire]!.roster.find((entry) => entry.id === command.leader)!
	leader.council = command.kind === "assign-councilor" ? command.position : ""
	MODIFIERS.invalidate()
}

function monthlyProgress({ state, empire }: EmpireRef): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } }) as Record<string, number | undefined>
	const base = councilors({ state, empire }).reduce(
		(sum, leader) => sum + CONSTANTS.councilAgendaBaseCouncilorMonthlyProgress + CONSTANTS.councilAgendaCouncilorProgressPerSkill * (leader.level + (mods["councilor-skill"] ?? 0)),
		0,
	)
	return base * Math.max(0, 1 + (mods["agenda-progress"] ?? 0))
}

function launchEffect({ state, empire, row }: LaunchParams): void {
	if (row.restores.length > 0) {
		COUNCIL_NODES.launch({ state, empire, row })
		return
	}
	const owned = state.techs[empire]!
	const tech = row.awards.find((id) => !owned.includes(id))
	if (tech !== undefined) {
		RESEARCH.bank({ state, empire, tech, fraction: row.awardProgress })
		return
	}
	GRANTS.apply({ state, empire, income: row.rewards, flat: [] })
}

function advance({ state, empire }: EmpireRef): void {
	const council = state.council[empire]!
	council.active = council.active.filter((entry) => entry.endsDay > state.day)
	const row = AGENDAS.get(council.agenda)
	if (row === undefined) return
	council.progress += monthlyProgress({ state, empire })
	if (council.progress < row.cost) return
	council.active.push({ id: row.id, endsDay: state.day + CONSTANTS.councilAgendaFinishModifierDuration })
	council.cooldowns[row.id] = state.day + row.cooldown
	FLAGS.add({ state, empire, flag: "focus_agendas_completed", amount: 1 }) // M28
	launchEffect({ state, empire, row })
	council.agenda = ""
	council.progress = 0
}

function month({ state }: StepParams): void {
	for (let empire = 0; empire < state.council.length; empire++) {
		COUNCIL_NODES.ensure({ state, empire })
		COUNCIL_COHESION.month({ state, empire })
		advance({ state, empire })
	}
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" && scope.kind !== "area") return {}
	const council = state.council[scope.empire]
	if (council === undefined) return {}
	const sets: ModifierSet[] = []
	const ruler = state.leaders[scope.empire]?.roster.find((leader) => leader.isRuler)
	const government = state.governments[scope.empire]!
	const bonus = GOVERNMENT.modifiers({ government })["councilor-skill"] ?? 0
	const authority = government.authority
	if (ruler !== undefined) {
		const own = RULERS.get(authority) ?? {}
		sets.push(Object.fromEntries(Object.entries(own).map(([key, value]) => [key, value * (ruler.level + bonus)])) as ModifierSet)
	}
	for (const leader of councilors({ state, empire: scope.empire })) {
		const row = SEATS.get(leader.council)
		if (row !== undefined) sets.push(seatMods({ state, empire: scope.empire, leader, row, bonus }))
	}
	if (scope.kind === "empire") sets.push({ "edict-fund-mult": COUNCIL_COHESION.fundMult({ state, empire: scope.empire }) } as ModifierSet)
	sets.push((AGENDA_ACTIVE.get(council.agenda) ?? {}) as ModifierSet)
	for (const entry of council.active) sets.push((AGENDA_FINISH.get(entry.id) ?? {}) as ModifierSet)
	return MODIFIERS.merge({ sets })
}

function seed({ state }: StepParams): void {
	state.council = state.species.map(() => empty())
}

function addEmpire({ state }: StepParams): void {
	state.council.push(empty())
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Council", source: modifierSource }],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [seed],
}

export const COUNCIL = {
	addEmpire,
	registration,
	validate,
	apply,
	seats,
	councilors,
	holder,
	agendas,
	monthlyProgress,
}
