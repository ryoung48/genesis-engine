import { SUBJECTS } from "@/model/starreach/diplomacy/subjects"
import type { GameState } from "@/model/starreach/state/types"

export type SubjectMeans = {
	subjects: number
	subjectsPerEmpire: number
	overlords: number
	maxPerOverlord: number
	empiresAsSubject: number
	meanLoyalty: number
	minLoyalty: number
	maxLoyalty: number
	independenceReady: number
	integrating: number
	presets: Record<string, number>
	specialistLevels: Record<string, number>
	tributeEnergy: number
	tributeMinerals: number
	tributeFood: number
	offersAccepted: number
	offersRejected: number
	integrationsStarted: number
	meanSubjectSystems: number
	meanOverlordSystems: number
}

const TRIBUTE = ["energy", "minerals", "food"] as const

function logged(state: GameState, kind: string, accepted: boolean): number {
	return state.log.filter((entry) => entry.kind === kind && entry.accepted === accepted).length
}

function systemsOf(state: GameState, empire: number): number {
	let count = 0
	for (const owner of state.galaxy.systemOwner) if (owner === empire) count += 1
	return count
}

function mean(values: number[]): number {
	return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length
}

export function subjectMeans(state: GameState): SubjectMeans {
	const list = state.subjects
	const empires = state.galaxy.homes.length
	const presets: Record<string, number> = {}
	const levels: Record<string, number> = {}
	const overlordCounts = new Map<number, number>()
	for (const record of list) {
		presets[record.preset] = (presets[record.preset] ?? 0) + 1
		if (record.specialist !== "") levels[`${record.specialist}-${record.level}`] = (levels[`${record.specialist}-${record.level}`] ?? 0) + 1
		overlordCounts.set(record.overlord, (overlordCounts.get(record.overlord) ?? 0) + 1)
	}
	const loyalties = list.map((record) => record.loyalty)
	const tribute = Object.fromEntries(TRIBUTE.map((resource) => [resource, list.reduce((sum, record) => sum + (record.tribute[resource] ?? 0), 0)]))
	return {
		subjects: list.length,
		subjectsPerEmpire: list.length / empires,
		overlords: overlordCounts.size,
		maxPerOverlord: Math.max(0, ...overlordCounts.values()),
		empiresAsSubject: new Set(list.map((record) => record.subject)).size,
		meanLoyalty: mean(loyalties),
		minLoyalty: loyalties.length === 0 ? 0 : Math.min(...loyalties),
		maxLoyalty: loyalties.length === 0 ? 0 : Math.max(...loyalties),
		independenceReady: list.filter((record) => SUBJECTS.independenceReady({ state, subject: record.subject })).length,
		integrating: list.filter((record) => record.integrating).length,
		presets,
		specialistLevels: levels,
		tributeEnergy: tribute.energy!,
		tributeMinerals: tribute.minerals!,
		tributeFood: tribute.food!,
		offersAccepted: logged(state, "offer-subjugation", true),
		offersRejected: logged(state, "offer-subjugation", false),
		integrationsStarted: logged(state, "integrate-subject", true),
		meanSubjectSystems: mean(list.map((record) => systemsOf(state, record.subject))),
		meanOverlordSystems: mean(list.map((record) => systemsOf(state, record.overlord))),
	}
}
