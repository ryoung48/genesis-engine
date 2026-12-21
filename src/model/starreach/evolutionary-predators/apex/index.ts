import { FLAGS } from "@/model/starreach/flags"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { MUTATION } from "@/model/starreach/mutation"
import type { ApexRecord, DefeatParams, EmpireRef, FailedParams } from "@/model/starreach/evolutionary-predators/apex/types"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const ORIGIN = "evolutionary-predators"
const DICTATORIAL = "autocrat"
const MACHINES = ["machine", "robot"]
const ROWS = new Map(TABLES.evopred().apex.map((row) => [row.id, TABLES.sumModifiers(row.modifiers)]))

function eligible({ state, empire }: EmpireRef): boolean {
	return state.empireTypes[empire]?.origin === ORIGIN && MUTATION.active({ state, empire }) && state.governments[empire]!.authority === DICTATORIAL
}

function rulerOf({ state, empire }: EmpireRef): number {
	return state.leaders[empire]?.roster.find((leader) => leader.isRuler)?.id ?? -1
}

function recordOf({ state, empire }: EmpireRef): ApexRecord | undefined {
	const ruler = rulerOf({ state, empire })
	if (ruler < 0 || !eligible({ state, empire })) return undefined
	const found = state.evopred.apex.find((entry) => entry.empire === empire)
	if (found !== undefined && found.leader === ruler) return found
	const fresh: ApexRecord = { empire, leader: ruler, defeated: [] }
	if (found === undefined) state.evopred.apex.push(fresh)
	else Object.assign(found, fresh)
	MODIFIERS.invalidate()
	return found ?? fresh
}

function defeat({ state, empire, species }: DefeatParams): void {
	const record = recordOf({ state, empire })
	const theirs = state.species[species]
	if (record === undefined || theirs === undefined) return
	const key = MACHINES.includes(theirs.archetype) ? "machine" : theirs.speciesClass
	if (!ROWS.has(key) || record.defeated.includes(key)) return
	record.defeated.push(key)
	FLAGS.raise({ state, empire, flag: `apex_${key}` })
	MODIFIERS.invalidate()
}

function warsWon({ state }: { state: StepParams["state"] }): void {
	const { records } = state.wars
	for (let index = state.evopred.warsSeen; index < records.length; index++) {
		const war = records[index]!
		if (war.outcome === "status-quo") continue
		const attackers = war.outcome === "attackers-won"
		defeat({ state, empire: attackers ? war.attacker : war.defender, species: attackers ? war.defender : war.attacker })
	}
	state.evopred.warsSeen = records.length
}

function subjects({ state }: { state: StepParams["state"] }): void {
	for (const entry of state.subjects) defeat({ state, empire: entry.overlord, species: entry.subject })
}

function resolutionFailed({ state, proposer, opposed }: FailedParams): void {
	for (const empire of opposed) if (empire !== proposer) defeat({ state, empire, species: proposer })
}

function month({ state }: StepParams): void {
	warsWon({ state })
	subjects({ state })
	for (const record of state.evopred.records) recordOf({ state, empire: record.empire })
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire") return {}
	const record = state.evopred.apex.find((entry) => entry.empire === scope.empire)
	if (record === undefined || !eligible({ state, empire: scope.empire }) || record.leader !== rulerOf({ state, empire: scope.empire })) return {}
	const total: Record<string, number> = {}
	for (const key of record.defeated) for (const [id, value] of Object.entries(ROWS.get(key)!)) total[id] = (total[id] ?? 0) + (value ?? 0)
	return total as ModifierSet
}

export const APEX = { month, modifierSource, resolutionFailed, recordOf }
