import { COMMUNITY } from "@/model/starreach/diplomacy/community"
import type { GameState } from "@/model/starreach/state/types"
import { TICK } from "@/model/starreach/tick"

export type CommunityMeans = {
	formed: boolean
	formedYear: number
	members: number
	sessions: number
	proposed: number
	passed: number
	failed: number
	vetoed: number
	active: string[]
	weightMin: number
	weightMean: number
	weightMax: number
	weightTopShare: number
	flagsHeld: number
	joined: number
	left: number
	rejected: number
}

const KINDS = ["join-community", "leave-community", "propose-resolution", "veto-resolution"]

function logged(state: GameState, kind: string, accepted: boolean): number {
	return state.log.filter((entry) => entry.kind === kind && entry.accepted === accepted).length
}

export function communityMeans(state: GameState): CommunityMeans {
	const { community } = state
	const weights = community.members.map((empire) => COMMUNITY.weight({ state, empire }))
	const total = weights.reduce((sum, value) => sum + value, 0)
	const outcomes = (kind: string): number => community.history.filter((record) => record.outcome === kind).length
	return {
		formed: community.formed,
		formedYear: community.formed ? TICK.dateOf({ day: community.formedDay }).year : 0,
		members: community.members.length,
		sessions: community.sessions,
		proposed: logged(state, KINDS[2]!, true),
		passed: outcomes("passed"),
		failed: outcomes("failed"),
		vetoed: outcomes("vetoed"),
		active: community.active.map((entry) => entry.id),
		weightMin: weights.length === 0 ? 0 : Math.min(...weights),
		weightMean: weights.length === 0 ? 0 : total / weights.length,
		weightMax: weights.length === 0 ? 0 : Math.max(...weights),
		weightTopShare: total === 0 ? 0 : [...weights].sort((a, b) => b - a).slice(0, 3).reduce((sum, value) => sum + value, 0) / total,
		flagsHeld: community.flags.length,
		joined: logged(state, KINDS[0]!, true),
		left: logged(state, KINDS[1]!, true),
		rejected: KINDS.reduce((sum, kind) => sum + logged(state, kind, false), 0),
	}
}
