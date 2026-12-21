import type { GameState } from "@/model/starreach/state/types"

export type AiDiplomacyYear = {
	year: number
	traditionsPerEmpire: number
	perksPerEmpire: number
	finishedTreesPerEmpire: number
	edictsActivePerEmpire: number
	edictsEnactedPerEmpire: number
	factionsPromotedPerEmpire: number
	factionsSuppressedPerEmpire: number
	promoteCommands: number
	suppressCommands: number
	pactsPerEmpire: number
	rivalsPerEmpire: number
	federations: number
	subjects: number
	resolutionsPassed: number
	resolutionSessions: number
	warsStarted: number
	coloniesTransferred: number
	systemsTransferred: number
	subjugated: number
	eliminated: number
	claimsHeld: number
	commands: Record<string, number>
}

export function acceptedCommands(state: GameState): Record<string, number> {
	const counts: Record<string, number> = {}
	for (const entry of state.log) {
		if (entry.accepted) counts[entry.kind] = (counts[entry.kind] ?? 0) + 1
	}
	return counts
}
