import type {
	MemberParams,
	NationParams,
} from "@/model/history/sim/engine/military/commitment/types"
import { NAVY } from "@/model/history/sim/engine/military/navy"
import { RECRUITMENT } from "@/model/history/sim/engine/military/recruitment"
import type { War } from "@/model/history/sim/engine/state/types"
import { MATH } from "@/model/shared/math/core"

const HOME_SHARE = 0.2

const NO_WARS: War[] = []

function warsOf({ state, nation }: NationParams): War[] {
	const wars = state.warsByMember.get(nation)
	return wars ? wars.map((idx) => state.wars[idx]) : NO_WARS
}

function weight({ state, nation, war }: MemberParams): number {
	const opponent =
		war.participants[nation] === "attacker" ? war.defender : war.attacker
	return Math.max(1, RECRUITMENT.strength({ state, nation: opponent }))
}

function fraction({ state, nation, war }: MemberParams): number {
	const wars = warsOf({ state, nation })
	if (!wars.includes(war)) return 0
	if (wars.length === 1) return 1
	let total = 0
	for (const other of wars) total += weight({ state, nation, war: other })
	return (
		HOME_SHARE / wars.length +
		((1 - HOME_SHARE) * weight({ state, nation, war })) / total
	)
}

function soldiers({ state, nation, war }: MemberParams): number {
	return state.armyCurrent[nation] * fraction({ state, nation, war })
}

function ships({ state, nation, war }: MemberParams): number {
	const wars = warsOf({ state, nation })
	const index = wars.indexOf(war)
	if (index < 0) return 0
	return MATH.apportion({
		shares: wars.map((other) => fraction({ state, nation, war: other })),
		total: NAVY.ships({ state, nation }),
	})[index]
}

export const COMMITMENT = { warsOf, fraction, soldiers, ships }
