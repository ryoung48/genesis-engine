import { SYNTH_QUEEN } from "@/model/starreach/actors/crisis/synth-queen"
import { ACTOR_FLEETS } from "@/model/starreach/actors/fleet"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { PLANET_EFFECTS } from "@/model/starreach/apocalypse/effects"
import { COMMANDS } from "@/model/starreach/commands"
import { HYPERTHERMIA } from "@/model/starreach/crisis-paths/hyperthermia"
import type { HyperRuleRef } from "@/model/starreach/crisis-paths/hyperthermia/types"
import { LATHE } from "@/model/starreach/crisis-paths/lathe"
import { OBJECTIVES } from "@/model/starreach/crisis-paths/objectives"
import type { EmpireRef, KillsRef, LevelRef, PathRef, PathRows, RecordRef, StateRef } from "@/model/starreach/crisis-paths/types"
import type { PathRecord } from "@/model/starreach/crisis-paths/types"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { RESEARCH } from "@/model/starreach/research"
import { FLAGS } from "@/model/starreach/flags"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { PAPERCLIPS } from "@/model/starreach/situations/paperclips"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { CrisisLevelRow, CrisisPathId, PlanetKillerRow } from "@/model/starreach/tables/types"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"

const PATHS = TABLES.crisisPaths()
const C = PATHS.constants[0]
const DAYS_PER_YEAR = PROGRESSION.DAYS_PER_YEAR
const PERK_PATH = new Map<string, CrisisPathId>(PATHS.paths.map((row) => [row.perk, row.id]))
const LEVELS = new Map<string, CrisisLevelRow>(PATHS.levels.map((row) => [row.id, row]))
const PERK_MODIFIERS = new Map(PATHS.perks.map((row) => [row.id, row.modifiers]))
const NEXUS = new Set(PATHS.nexusStages.map((row) => row.id))
const RESOLUTIONS = new Map(PATHS.resolutions.map((row) => [row.id, row.count]))
const HELD_ELSEWHERE_FLAG = "crisis_perk_held_elsewhere"
const HYPERTHERMIA_ELSEWHERE_FLAG = "hyperthermia_perk_held_elsewhere" // M43c: the perk's count_playable_country term (ascension_perks/00_ascension_perks.txt:814-819)
const LEVEL_FLAG = "crisis_level:" // M43c: has_crisis_level leaves compile to this flag (scripts/starreach/triggers.py)
const PERK_FLAG = "menace_perk:" // M43c: has_menace_perk = menp_hyperthermia_* (scripts/starreach/tables_traditions.py)
const THESIS_TECH = "cosmogenesis-crisis-3"
const PROJECT_SHARE = 0.5
const EXODUS_DELAY_DAYS = 10 + 7 + 15
const EXODUS_STAR_SHARE = 0.1
const FIRST_LEVEL = 1
const LAST_LEVEL = 5
const DEVASTATE: PlanetKillerRow = { ...TABLES.apocalypse().weapons[0]!, effects: [{ op: "kill-pops", who: "all" }, { op: "destroy-colony" }] }

function rowsOf({ path }: PathRef): PathRows {
	const row = PATHS.paths.find((entry) => entry.id === path)!
	return { row, levels: row.levels.map((id) => LEVELS.get(id)!) }
}

function levelRow({ path, level }: LevelRef): CrisisLevelRow {
	return rowsOf({ path }).levels[level - 1]!
}

function blank({ state, empire, path }: EmpireRef & PathRef): PathRecord {
	const owners: Record<number, number> = {}
	for (const colony of state.colonies) owners[colony.id] = colony.empire
	return {
		empire, path, since: state.day, level: 0, levelDay: state.day, earned: 0, theses: 0, projects: 0, progress: 0, counters: {}, owners, rewarded: [],
		nextYearly: state.day + DAYS_PER_YEAR, techsSeen: (state.techs[empire] ?? []).length, worldDay: -1, worldDone: false, capital: 0, modules: {}, building: "", buildDone: 0,
		chips: 0, produced: 0, needleDay: -1, needleDone: -1, exodusDone: false, declared: false,
		hyper: { core: [], conduitDay: -1, stopped: false, won: false, conduits: [], targets: [], crisisStars: [], firestorm: {}, spawned: 0, killed: 0, ignited: 0, lost: 0, ended: "", crucible: -1, halted: false, notices: [], warsDay: state.day },
	}
}

function recordOf({ state, empire }: EmpireRef): PathRecord | undefined {
	return state.crisisPaths.records.find((record) => record.empire === empire)
}

function perksOf({ state, empire }: EmpireRef): string[] {
	return state.traditions[empire]?.perks ?? []
}

function unlock({ state, record }: RecordRef): void {
	record.level += 1
	record.levelDay = state.day
	const row = levelRow({ path: record.path, level: record.level })
	for (const tech of row.awards) RESEARCH.addOption({ state, empire: record.empire, tech })
	FLAGS.raise({ state, empire: record.empire, flag: `${LEVEL_FLAG}${row.id.replaceAll("-", "_")}` })
	for (const perk of row.perks) FLAGS.raise({ state, empire: record.empire, flag: `${PERK_FLAG}${perk.replaceAll("-", "_")}` })
	if (record.path === "hyperthermia") HYPERTHERMIA.unlocked({ state, record })
	if (record.path === "nemesis" && record.level === LAST_LEVEL) declare({ state, record })
	MODIFIERS.invalidate()
}

function declare({ state, record }: RecordRef): void {
	record.declared = true
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (empire === record.empire || state.wars.eliminated.includes(empire) || ACTOR_ROSTER.kindOf({ state, empire }) !== "regular") continue
		RELATIONS.meet({ state, a: empire, b: record.empire })
		COMMANDS.apply({ state, command: { kind: "declare-war", empire, target: record.empire, goal: "end-threat-crisis" } })
	}
}

function allowedNext({ state, record }: RecordRef): boolean {
	return record.path !== "hyperthermia" || HYPERTHERMIA.allowed({ state, record, level: record.level + 1 })
}

function sync({ state }: StateRef): void {
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (ACTOR_ROSTER.kindOf({ state, empire }) !== "regular" || state.wars.eliminated.includes(empire)) continue
		const path = perksOf({ state, empire }).map((perk) => PERK_PATH.get(perk)).find((entry) => entry !== undefined)
		if (path === undefined || recordOf({ state, empire }) !== undefined) continue
		const record = blank({ state, empire, path })
		state.crisisPaths.records.push(record)
		if (path === "hyperthermia") HYPERTHERMIA.begin({ state, record })
		if (allowedNext({ state, record })) unlock({ state, record })
		if (path === "nemesis") for (let other = 0; other < state.galaxy.homes.length; other++) if (other !== empire) FLAGS.raise({ state, empire: other, flag: HELD_ELSEWHERE_FLAG })
		if (path === "hyperthermia") for (let other = 0; other < state.galaxy.homes.length; other++) if (other !== empire) FLAGS.raise({ state, empire: other, flag: HYPERTHERMIA_ELSEWHERE_FLAG })
	}
}

function held({ state, record }: RecordRef): boolean {
	return !state.wars.eliminated.includes(record.empire) && perksOf({ state, empire: record.empire }).some((perk) => PERK_PATH.get(perk) === record.path)
}

function yearly({ state, record }: RecordRef): void {
	if (state.day < record.nextYearly) return
	record.nextYearly += DAYS_PER_YEAR
	const subjects = SUBJECT_RECORDS.ofOverlord({ state, overlord: record.empire })
	if (record.path === "nemesis") {
		OBJECTIVES.complete({ state, record, id: "crisobj-have-vassals", times: subjects.length })
		return
	}
	if (record.path === "hyperthermia") {
		HYPERTHERMIA.yearly({ state, record })
		return
	}
	OBJECTIVES.complete({ state, record, id: "crisobj-have-scholarium-vassals", times: subjects.filter((entry) => entry.specialist === "scholarium").length })
	OBJECTIVES.complete({ state, record, id: "crisobj-have-science-nexuses", times: state.megastructures.sites.filter((site) => site.empire === record.empire && NEXUS.has(site.stage)).length })
	const science = state.community.active.reduce((sum, entry) => sum + (RESOLUTIONS.get(entry.id) ?? 0), 0)
	OBJECTIVES.complete({ state, record, id: "crisobj-galcom-science-resolution", times: state.community.formed && state.community.members.includes(record.empire) ? science : 0 })
}

function conquests({ state, record }: RecordRef): number {
	let taken = 0
	for (const colony of state.colonies) {
		const before = record.owners[colony.id]
		if (colony.empire === record.empire && before !== undefined && before !== record.empire) taken += 1
		record.owners[colony.id] = colony.empire
	}
	return taken
}

function vassals({ state, record }: RecordRef): number {
	const fresh = SUBJECT_RECORDS.ofOverlord({ state, overlord: record.empire }).filter((entry) => !record.rewarded.includes(entry.subject))
	for (const entry of fresh) record.rewarded.push(entry.subject)
	return fresh.length
}

function nemesis({ state, record }: RecordRef): void {
	const taken = conquests({ state, record })
	OBJECTIVES.complete({ state, record, id: "crisobj-conquer-worlds", times: taken })
	OBJECTIVES.complete({ state, record, id: "crisobj-vassalise-empires", times: vassals({ state, record }) })
	const gone = state.wars.eliminated.filter((empire) => ACTOR_ROSTER.kindOf({ state, empire }) === "regular").length
	const seen = record.counters.eliminated ?? 0
	record.counters.eliminated = gone
	OBJECTIVES.complete({ state, record, id: "crisobj-destroy-empires", times: taken > 0 ? Math.max(0, gone - seen) : 0 })
}

function cosmogenesis({ state, record }: RecordRef): void {
	const known = (state.techs[record.empire] ?? []).length
	OBJECTIVES.complete({ state, record, id: "crisobj-research-tech", times: Math.max(0, known - record.techsSeen) })
	record.techsSeen = known
	LATHE.month({ state, record })
}

function project({ state, record }: RecordRef): void {
	const stock = state.stockpiles[record.empire]!
	if (record.path === "nemesis") {
		if (record.level >= LAST_LEVEL || record.projects >= record.level) return
		record.progress += PROJECT_SHARE * Math.max(0, stock.net.society)
		const cost = levelRow({ path: record.path, level: record.level + 1 }).project
		if (record.progress >= cost) {
			record.projects += 1
			record.progress = 0
		}
		return
	}
	if (record.path === "hyperthermia") return
	if (record.level < 4 || !(state.techs[record.empire] ?? []).includes(THESIS_TECH) || record.needleDone >= 0) return
	record.progress += PROJECT_SHARE * Math.max(0, stock.net.physics)
	if (record.progress < C.thesisCost + C.thesisCostPerLevel * record.theses) return
	record.theses += 1
	record.progress = 0
	OBJECTIVES.complete({ state, record, id: "crisobj-research-thesis", times: 1 })
}

function advance({ state, record }: RecordRef): void {
	if (record.level >= LAST_LEVEL || (record.level > 0 && state.day - record.levelDay < C.minimumPerkDays)) return
	const row = levelRow({ path: record.path, level: record.level + 1 })
	if (record.earned < row.requiredCurrency) return
	if (row.tech !== "" && !(state.techs[record.empire] ?? []).includes(row.tech)) return
	if (record.theses < row.theses) return
	if (record.path === "nemesis" && record.projects < record.level) return
	if (row.independent && SUBJECT_RECORDS.overlordOf({ state, subject: record.empire }) >= 0) return
	if (!allowedNext({ state, record })) return
	unlock({ state, record })
}

function exodus({ state, record }: RecordRef): void {
	if (record.exodusDone || record.needleDone < 0 || state.day - record.needleDone < EXODUS_DELAY_DAYS) return
	record.exodusDone = true
	for (const fleet of ACTOR_FLEETS.ofEmpire({ state, empire: record.empire })) ACTOR_FLEETS.disband({ state, fleet })
	const rng = STATE.rng({ state })
	const doomed = new Set<number>()
	const stars = Math.round(state.galaxy.systemCount * EXODUS_STAR_SHARE)
	while (doomed.size < stars) doomed.add(rng.randint(0, state.galaxy.systemCount - 1))
	for (const colony of state.colonies) {
		if (colony.empire === record.empire || doomed.has(colony.system)) PLANET_EFFECTS.run({ state, empire: record.empire, row: DEVASTATE, body: colony.body })
	}
	state.galaxy.systemOwner.forEach((owner, system) => {
		if (owner === record.empire) state.galaxy.systemOwner[system] = -1
	})
	const outposts = state.territory.outposts.filter((outpost) => outpost.empire === record.empire).length
	state.territory.outposts = state.territory.outposts.filter((outpost) => outpost.empire !== record.empire)
	state.stockpiles[record.empire]!.outposts -= outposts
	state.crisisPaths.records = state.crisisPaths.records.filter((entry) => entry !== record)
	MODIFIERS.invalidate()
}

function step({ state, record }: RecordRef): void {
	if (record.path === "nemesis") nemesis({ state, record })
	else if (record.path === "hyperthermia") HYPERTHERMIA.month({ state, record })
	else cosmogenesis({ state, record })
	yearly({ state, record })
	project({ state, record })
	advance({ state, record })
	if (record.path === "cosmogenesis") exodus({ state, record })
}

function month({ state }: StateRef): void {
	sync({ state })
	for (const record of [...state.crisisPaths.records]) {
		if (held({ state, record })) step({ state, record })
		else if (record.path === "hyperthermia") HYPERTHERMIA.destroyed({ state, record }) // M43f: infernals.1050
	}
}

function kills({ state, destroyed }: KillsRef): void {
	if (destroyed.length === 0 || state.crisisPaths.records.length === 0) return
	for (const record of state.crisisPaths.records) {
		if (record.path !== "nemesis") continue
		let count = 0
		for (const entry of destroyed) {
			if (entry.empire === record.empire || !RELATIONS.atWar({ state, a: record.empire, b: entry.empire })) continue
			if (state.fleets.fleets.some((fleet) => fleet.empire === record.empire && fleet.system === entry.system)) count += 1
		}
		OBJECTIVES.complete({ state, record, id: "crisobj-destroy-enemy-ships", times: count })
	}
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" || state.crisisPaths.records.length === 0) return {}
	const record = recordOf({ state, empire: scope.empire })
	if (record === undefined) return {}
	const entries = []
	for (let level = FIRST_LEVEL; level <= record.level; level++) for (const perk of levelRow({ path: record.path, level }).perks) entries.push(...(PERK_MODIFIERS.get(perk) ?? []))
	return TABLES.sumModifiers(entries) as ModifierSet
}

const registration: DomainRegistration = { modifierSources: [{ label: "Crisis path", source: modifierSource }, { label: "Synth queen", source: SYNTH_QUEEN.modifierSource }, { label: "Obsessional directive", source: PAPERCLIPS.modifierSource }], aiSteps: [], monthlySteps: [month, PAPERCLIPS.month], generationSteps: [] }

function scriptedRule(params: HyperRuleRef): boolean {
	return HYPERTHERMIA.scriptedRule(params)
}

export const CRISIS_PATH = { bombarded: HYPERTHERMIA.bombarded, registration, month, kills, recordOf, levelRow, scriptedRule }
