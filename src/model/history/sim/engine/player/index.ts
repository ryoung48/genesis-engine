import type { PlayerRealmParams } from "@/model/history/sim/engine/player/types"

// True for every realm the player's ruler holds, unions included.
function rules({ state, p }: PlayerRealmParams): boolean {
	if (!state.player) return false
	const { rulerId } = state.leaderRuntime
	return (
		p === state.player.realm ||
		(rulerId[p] >= 0 && rulerId[p] === rulerId[state.player.realm])
	)
}

export const PLAYER = { rules }
