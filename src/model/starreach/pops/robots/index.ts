import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COLONY } from "@/model/starreach/colonies"
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import type { Colony, Stratum } from "@/model/starreach/colonies/types"
import { CONDITIONS } from "@/model/starreach/conditions"
import { ECONOMY } from "@/model/starreach/economy"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { GOVERNMENT } from "@/model/starreach/government"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { CONVERSION } from "@/model/starreach/pops/conversion"
import type {
	EmpireRef,
	FlagParams,
	MajorityRef,
	RecordRef,
	RegroupParams,
	StrengthResult,
	Uprising,
} from "@/model/starreach/pops/robots/types"
import { UPRISING } from "@/model/starreach/revolts/uprising"
import { SPECIES } from "@/model/starreach/species"
import { SITUATION } from "@/model/starreach/situations"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { RobotStageRow } from "@/model/starreach/tables/types"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const EXT = TABLES.speciesExt()
const C = EXT.constants[0]
const JOB_CATEGORY = new Map(TABLES.economy().jobs.map((job) => [job.id, job.category]))
const OUTLAWED = "robots-outlawed"
const AI_OUTLAWED = "ai-outlawed"
const FULL_RIGHTS = "ai-full-rights"
const MIN_GROUP = 1e-6
const ASSIMILATION_CLASS_EXCLUDED = "cosmogenesis-world"
const ROW = SITUATION.row({ type: "situation-machine-uprising" })
const COMPLETE = SITUATION.completeAt({ row: ROW })
const NO_CONTEXT = CONDITIONS.empire({})
const TRIGGER_TECHS = [["combat-computers-3"], ["synthetic-workers"]]

function governed({ state, empire }: EmpireRef): boolean {
	return state.empireTypes[empire]!.kind !== "machine"
}

function flagged({ state, empire, flag }: FlagParams): boolean {
	return state.policies[empire]?.flags.includes(flag) ?? false
}

function stage({ state, empire }: EmpireRef): RobotStageRow | undefined {
	let found: RobotStageRow | undefined
	for (const row of EXT.robotStages) if (PREREQUISITES.met({ state, empire, techs: row.prerequisites })) found = row
	return found
}

function stratumOf({ state, empire }: EmpireRef): Stratum {
	if (flagged({ state, empire, flag: OUTLAWED })) return "undesirable"
	if (flagged({ state, empire, flag: FULL_RIGHTS })) return "full"
	return stage({ state, empire })?.stratum ?? EXT.robotStages[0]!.stratum
}

function empireColonies({ state, empire }: EmpireRef): Colony[] {
	return state.colonies.filter((colony) => colony.empire === empire)
}

function regroup({ state, empire, species, stratum }: RegroupParams): void {
	const ethic = stratum === "full" ? GOVERNMENT.baseEthic({ id: state.governments[empire]!.ethics[0] ?? "" }) : ""
	for (const colony of empireColonies({ state, empire })) {
		const mine = colony.groups.filter((group) => group.speciesId === species)
		if (mine.length === 0) continue
		const total = mine.reduce((sum, group) => sum + group.count, 0)
		const at = colony.groups.indexOf(mine[0]!)
		colony.groups = colony.groups.filter((group) => group.speciesId !== species)
		colony.groups.splice(Math.min(at, colony.groups.length), 0, { speciesId: species, stratum, ethic, count: total })
	}
}

function sync({ state }: StepParams): void {
	for (const rights of state.rights) {
		if (!SPECIES.assembled({ state, empire: rights.empire, species: rights.species }) || !governed({ state, empire: rights.empire })) continue
		const stratum = stratumOf({ state, empire: rights.empire })
		const living = stratum === "undesirable" || stratum === "full" ? "normal" : "servitude"
		const changed = rights.citizenship !== stratum || rights.livingStandard !== living
		rights.citizenship = stratum
		rights.livingStandard = living
		if (changed) regroup({ state, empire: rights.empire, species: rights.species, stratum })
	}
}

function assimilationMonth({ state }: StepParams): void {
	for (const colony of state.colonies) {
		if (!colony.groups.some((group) => group.stratum === "assimilation" && group.count > MIN_GROUP) || state.worlds.bodies.classId[colony.body] === ASSIMILATION_CLASS_EXCLUDED) continue
		CONVERSION.assimilate({ state, empire: colony.empire, colony })
	}
}

function recordOf({ state, empire }: EmpireRef): Uprising {
	let record = state.robots.uprisings.find((entry) => entry.empire === empire)
	if (record === undefined) {
		record = { empire, cruelty: 0, outlawCharged: false, progress: 0, warned: false, startDay: -1, outcome: "dormant", start: -1, end: -1, newEmpire: -1 }
		state.robots.uprisings.push(record)
	}
	return record
}

function strength({ state, empire }: EmpireRef): StrengthResult {
	const outlawed = flagged({ state, empire, flag: AI_OUTLAWED })
	let total = 0
	let pops = 0
	for (const colony of empireColonies({ state, empire })) {
		pops += COLONY.totalPops({ groups: colony.groups })
		if (!colony.groups.some((group) => SPECIES.assembled({ state, empire, species: group.speciesId }))) continue
		const { filled } = ECONOMY.fill({ colony, capacity: COLONY.capacity({ state, colony: colony.id }) })
		colony.groups.forEach((group, index) => {
			if (!SPECIES.assembled({ state, empire, species: group.speciesId })) return
			let specialists = 0
			for (const [job, taken] of Object.entries(filled)) if (JOB_CATEGORY.get(job) === "specialist") specialists += taken[index] ?? 0
			total += specialists * C.strengthSpecialist * (outlawed ? C.strengthOutlawedMult : 1) + (group.count - specialists) * C.strengthOther
		})
	}
	return { strength: total, pops }
}

function robotValue({ state, empire }: EmpireRef): number {
	const { strength: power, pops } = strength({ state, empire })
	if (pops <= 0) return 0
	return Math.min(C.headcountMax, power / C.headcountDivide) + Math.min(C.proportionMax, (C.proportionMultiply * power) / pops)
}

function hasRobots({ state, empire }: EmpireRef): boolean {
	return empireColonies({ state, empire }).some((colony) => colony.groups.some((group) => group.count > 0 && SPECIES.assembled({ state, empire, species: group.speciesId })))
}

function robotShare({ state, colony }: MajorityRef): number {
	const total = COLONY.totalPops({ groups: colony.groups })
	const robots = colony.groups.filter((group) => SPECIES.assembled({ state, empire: colony.empire, species: group.speciesId })).reduce((sum, group) => sum + group.count, 0)
	return total > 0 ? robots / total : 0
}

function breakaway({ state, record }: RecordRef): void {
	const { empire } = record
	const capital = state.colonies.find((colony) => colony.empire === empire)?.system ?? -1
	const holders = empireColonies({ state, empire }).filter((colony) => colony.system !== capital && colony.occupier === COLONY.NO_OCCUPIER && robotShare({ state, colony }) > 0.5)
	if (holders.length === 0) {
		record.outcome = "failed"
		record.end = state.day
		return
	}
	const counts = new Map<number, number>()
	for (const colony of holders) for (const group of colony.groups) if (SPECIES.assembled({ state, empire, species: group.speciesId })) counts.set(group.speciesId, (counts.get(group.speciesId) ?? 0) + group.count)
	const founder = [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]![0]
	const systems = [...new Set(holders.map((colony) => colony.system))].sort((a, b) => a - b)
	record.newEmpire = UPRISING.rise({ state, from: empire, systems, founder, rule: "machine" })
	record.outcome = "breakaway"
	record.end = state.day
	state.revolts.records.push({ colony: holders[0]!.id, empire, start: record.start, end: state.day, peak: COMPLETE, outcome: "breakaway", newEmpire: record.newEmpire })
}

function monthlyProgress({ state, record }: RecordRef): number {
	const { empire } = record
	const value = robotValue({ state, empire })
	const full = flagged({ state, empire, flag: FULL_RIGHTS })
	let delta = ROW.monthly.base
	if (value > C.uprisingMinValue) delta += value
	if (record.cruelty > C.uprisingCrueltyThreshold) delta += C.uprisingCrueltyAdd
	if (full) delta += C.uprisingFullRightsAdd
	const evaded = value <= C.uprisingMinValue || empireColonies({ state, empire }).length < C.uprisingMinPlanets || (full && value < C.uprisingFullRightsMinValue)
	return evaded ? delta + C.uprisingEvadedAdd : delta
}

function chargeCruelty({ state, record }: RecordRef): void {
	const { empire } = record
	const rights = state.rights.filter((row) => row.empire === empire && SPECIES.assembled({ state, empire, species: row.species }) && row.citizenship === "undesirable")
	if (rights.length > 0) record.cruelty += C.crueltyPerPurge
	const outlawed = flagged({ state, empire, flag: OUTLAWED }) || flagged({ state, empire, flag: AI_OUTLAWED })
	if (outlawed && !record.outlawCharged) {
		record.cruelty += C.crueltyOutlaw
		record.outlawCharged = true
	}
}

function robotGroupCount({ state, empire }: EmpireRef): number {
	return empireColonies({ state, empire }).reduce((sum, colony) => sum + colony.groups.filter((group) => group.count > MIN_GROUP && SPECIES.assembled({ state, empire, species: group.speciesId })).length, 0)
}

function robotPopShare({ state, empire }: EmpireRef): number {
	let robots = 0
	let total = 0
	for (const colony of empireColonies({ state, empire })) {
		total += COLONY.totalPops({ groups: colony.groups })
		robots += colony.groups.filter((group) => SPECIES.assembled({ state, empire, species: group.speciesId })).reduce((sum, group) => sum + group.count, 0)
	}
	return total > 0 ? robots / total : 0
}

function holdsRobotPlanet({ state, empire }: EmpireRef): boolean {
	return empireColonies({ state, empire }).some((colony) => colony.occupier === COLONY.NO_OCCUPIER && colony.groups.some((group) => group.count > MIN_GROUP && SPECIES.assembled({ state, empire, species: group.speciesId })))
}

function gatekept({ state, empire }: EmpireRef): boolean {
	if (EMPIRE_TYPES.gestalt({ empireType: state.empireTypes[empire]! }) || ACTOR_ROSTER.isActor({ state, empire })) return false
	if (flagged({ state, empire, flag: FULL_RIGHTS }) || flagged({ state, empire, flag: OUTLAWED })) return false
	return TRIGGER_TECHS.some((techs) => PREREQUISITES.met({ state, empire, techs }))
}

function overThreshold({ state, empire }: EmpireRef): boolean {
	return robotGroupCount({ state, empire }) > C.uprisingGroupsMin || robotPopShare({ state, empire }) > C.uprisingShareMin
}

function decadePulse({ state }: StepParams): boolean {
	const pulse = C.uprisingPulseYears * PROGRESSION.DAYS_PER_YEAR
	return state.day > 0 && state.day % pulse === 0 && state.day / PROGRESSION.DAYS_PER_YEAR >= state.actors.midGameStart - C.uprisingGateYearsBeforeMid
}

function begin({ state, record }: RecordRef): void {
	record.startDay = -1
	record.outcome = "active"
	record.progress = ROW.initialProgress
	record.start = state.day
}

function warn({ state, record }: RecordRef): void {
	const rng = STATE.rng({ state })
	record.warned = true
	if (rng.random() * (C.uprisingFalseAlarmWeight + C.uprisingConfirmWeight) < C.uprisingFalseAlarmWeight) return
	record.startDay = state.day + C.uprisingWarningDelayDays + Math.floor(rng.random() * (C.uprisingWarningDelayDays + 1))
}

function decadeRoll({ state, record }: RecordRef): void {
	const { empire } = record
	if (!gatekept({ state, empire }) || STATE.rng({ state }).random() >= C.uprisingDecadeChance) return
	if (!holdsRobotPlanet({ state, empire }) || !overThreshold({ state, empire })) return
	const warnWeight = record.warned ? 0 : C.uprisingWarnWeight
	if (STATE.rng({ state }).random() * (warnWeight + C.uprisingNowWeight) < warnWeight) warn({ state, record })
	else begin({ state, record })
}

function dormantStep({ state, record }: RecordRef): void {
	if (record.startDay >= 0) {
		if (state.day < record.startDay) return
		if (holdsRobotPlanet({ state, empire: record.empire })) begin({ state, record })
		else record.startDay = -1
		return
	}
	if (decadePulse({ state })) decadeRoll({ state, record })
}

function warned({ state, empire }: EmpireRef): boolean {
	return state.robots.uprisings.find((entry) => entry.empire === empire)?.warned ?? false
}

function uprisingFor({ state, empire }: EmpireRef): void {
	const existing = state.robots.uprisings.find((entry) => entry.empire === empire)
	if (existing === undefined && !hasRobots({ state, empire })) return
	const record = existing ?? recordOf({ state, empire })
	if (record.outcome === "failed" || record.outcome === "breakaway") return
	if (hasRobots({ state, empire })) chargeCruelty({ state, record })
	if (record.outcome === "dormant") {
		dormantStep({ state, record })
		return
	}
	const tracked = { progress: record.progress, peak: record.progress }
	const step = SITUATION.advance({ row: ROW, record: tracked, delta: SITUATION.monthlyDelta({ row: ROW, native: { total: () => monthlyProgress({ state, record }), checks: {}, values: {} } }) })
	record.progress = tracked.progress
	if (step === "complete") breakaway({ state, record })
	else if (step === "fail") {
		record.outcome = "failed"
		record.end = state.day
	}
}

function uprisingMonth({ state }: StepParams): void {
	const empires = state.empireTypes.length
	for (let empire = 0; empire < empires; empire++) {
		if (governed({ state, empire })) uprisingFor({ state, empire })
	}
}

function stageOutput({ progress }: Pick<Uprising, "progress">): number {
	const total: Record<string, number> = {}
	SITUATION.modifiers({ row: ROW, record: { progress, approach: SITUATION.defaultApproach({ row: ROW }), peak: progress }, context: () => NO_CONTEXT, archetype: "", target: false }, total)
	return total["job-output:all"] ?? 0
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "group" || !governed({ state, empire: scope.empire })) return {}
	const species = state.species[scope.species]
	if (species === undefined) return {}
	let output = 0
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: scope.empire } }) as Record<string, number | undefined>
	if (SPECIES.assembled({ state, empire: scope.empire, species: scope.species })) output += mods["robot-output"] ?? 0
	if (species.form === "cyborg") output += mods["cyborg-output"] ?? 0
	const record = state.robots.uprisings.find((entry) => entry.empire === scope.empire && entry.outcome === "active")
	if (record !== undefined) output += stageOutput(record)
	return output === 0 ? {} : { "job-output:all": output }
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Robots", source: modifierSource }],
	aiSteps: [],
	monthlySteps: [assimilationMonth, sync, uprisingMonth],
	generationSteps: [],
}

export const ROBOTS = {
	registration,
	stratumOf,
	stage,
	robotValue,
	warned,
	governed,
	flagged,
	sync,
}
