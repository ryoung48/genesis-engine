import { FEDERATION_PERKS } from "@/model/starreach/diplomacy/federations/perks"
import type { GameState } from "@/model/starreach/state/types"

export type FederationMeans = {
	federations: number
	membersPerFederation: number
	empiresInFederations: number
	meanCohesion: number
	meanExperience: number
	maxLevel: number
	levels: Record<string, number>
	types: Record<string, number>
	formed: number
	joined: number
	left: number
	kicked: number
	rejected: number
}

const KINDS = ["form-federation", "invite-to-federation", "leave-federation", "kick-from-federation"]

function logged(state: GameState, kind: string, accepted: boolean): number {
	return state.log.filter((entry) => entry.kind === kind && entry.accepted === accepted).length
}

export function federationMeans(state: GameState): FederationMeans {
	const list = state.federations.list
	const levels: Record<string, number> = {}
	const types: Record<string, number> = {}
	for (const federation of list) {
		const level = FEDERATION_PERKS.level({ federation })
		levels[level] = (levels[level] ?? 0) + 1
		types[federation.type] = (types[federation.type] ?? 0) + 1
	}
	const members = list.reduce((sum, federation) => sum + federation.members.length, 0)
	return {
		federations: list.length,
		membersPerFederation: list.length === 0 ? 0 : members / list.length,
		empiresInFederations: members,
		meanCohesion: list.length === 0 ? 0 : list.reduce((sum, federation) => sum + federation.cohesion, 0) / list.length,
		meanExperience: list.length === 0 ? 0 : list.reduce((sum, federation) => sum + federation.experience, 0) / list.length,
		maxLevel: list.reduce((best, federation) => Math.max(best, FEDERATION_PERKS.level({ federation })), 0),
		levels,
		types,
		formed: logged(state, KINDS[0]!, true),
		joined: logged(state, KINDS[1]!, true),
		left: logged(state, KINDS[2]!, true),
		kicked: logged(state, KINDS[3]!, true),
		rejected: KINDS.reduce((sum, kind) => sum + logged(state, kind, false), 0),
	}
}
