import type { CouncilRef, SeatRef, SeizeRef } from "@/model/starreach/diplomacy/community/council/types"
import { DIPLOMATIC_WEIGHT } from "@/model/starreach/diplomacy/community/weight"

function refresh({ state }: CouncilRef): void {
	const { community } = state
	community.permanent = community.permanent.filter((empire) => community.members.includes(empire))
	const ranked = community.members
		.map((empire) => ({ empire, weight: DIPLOMATIC_WEIGHT.of({ state, empire }) }))
		.sort((a, b) => b.weight - a.weight || a.empire - b.empire)
	community.ranking = ranked.map((entry) => entry.empire)
	if (community.councilSize === 0) {
		community.council = []
		return
	}
	const open = Math.max(0, community.councilSize - community.permanent.length)
	community.council = [...community.permanent, ...ranked.filter((entry) => !community.permanent.includes(entry.empire)).slice(0, open).map((entry) => entry.empire)]
}

function seated({ state, empire }: SeatRef): boolean {
	return state.community.council.includes(empire)
}

function permanent({ state, empire }: SeatRef): boolean {
	return state.community.permanent.includes(empire)
}

function seize({ state, winner, loser }: SeizeRef): void {
	const { community } = state
	community.permanent = [...community.permanent.filter((empire) => empire !== loser && empire !== winner), winner]
	community.council = community.council.filter((empire) => empire !== loser)
	community.revision += 1
	refresh({ state })
}

export const COUNCIL = { refresh, seated, permanent, seize }
