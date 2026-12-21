import { COMBAT } from "@/model/starreach/combat"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import type { EmpireRef, EmpireWarRef, EnrollRef, FindRef, OpposedRef, PairRef, SideRef, TruceRef, WarRef } from "@/model/starreach/war/records/types"
import type { WarGoalKind } from "@/model/starreach/tables/types"
import type { Participant, War, WarSide } from "@/model/starreach/war/types"

const OPPOSITE: Record<WarSide, WarSide> = { attackers: "defenders", defenders: "attackers" }

function opposite(side: WarSide): WarSide {
	return OPPOSITE[side]
}

function members({ war, side }: Pick<SideRef, "war" | "side">): number[] {
	return war.participants.filter((participant) => participant.side === side).map((participant) => participant.empire)
}

function participant({ war, empire }: Pick<EmpireWarRef, "war" | "empire">): Participant | undefined {
	return war.participants.find((entry) => entry.empire === empire)
}

function sideOf({ war, empire }: Pick<EmpireWarRef, "war" | "empire">): WarSide | null {
	return participant({ war, empire })?.side ?? null
}

function leaderOf({ war, side }: Pick<SideRef, "war" | "side">): number {
	return side === "attackers" ? war.attacker : war.defender
}

function goalOf({ war, side }: Pick<SideRef, "war" | "side">): WarGoalKind {
	return side === "attackers" ? war.attackerGoal : war.defenderGoal
}

function warsOf({ state, empire }: EmpireRef): War[] {
	return state.wars.active.filter((war) => participant({ war, empire }) !== undefined)
}

function between({ state, a, b }: PairRef): War[] {
	return state.wars.active.filter((war) => {
		const first = sideOf({ war, empire: a })
		const second = sideOf({ war, empire: b })
		return first !== null && second !== null && first !== second
	})
}

function find({ state, id }: FindRef): War | undefined {
	return state.wars.active.find((war) => war.id === id)
}

function opposed({ war, empire }: OpposedRef): number[] {
	const side = sideOf({ war, empire })
	return side === null ? [] : members({ war, side: opposite(side) })
}

function syncPair({ state, a, b }: PairRef): void {
	const hostile = between({ state, a, b }).length > 0
	COMBAT.setHostile({ state, a, b, hostile })
	if (hostile) return
	RELATIONS.remove({ state, kind: "war", from: a, to: b })
	RELATIONS.remove({ state, kind: "war", from: b, to: a })
}

function link({ state, war }: WarRef): void {
	for (const attacker of members({ war, side: "attackers" })) {
		for (const defender of members({ war, side: "defenders" })) {
			COMBAT.setHostile({ state, a: attacker, b: defender, hostile: true })
			RELATIONS.add({ state, kind: "war", from: attacker, to: defender })
		}
	}
}

function unlink({ state, war }: WarRef): void {
	for (const attacker of members({ war, side: "attackers" })) {
		for (const defender of members({ war, side: "defenders" })) syncPair({ state, a: attacker, b: defender })
	}
}

function enroll({ state, war, empire, side }: EnrollRef): void {
	war.participants.push({
		empire,
		side,
		joined: state.day,
		shipUnits: 0,
		passiveUnits: 0,
		attritionUnits: 0,
		hopelessMonths: 0,
		highMonths: 0,
		staleCount: 0,
		assaultLostStart: state.armies.ledger[empire]!.assaultLost,
		popsKilledStart: state.armies.ledger[empire]!.popsKilled,
	})
}

function truceBetween({ state, a, b }: PairRef): boolean {
	return state.wars.truces.some((truce) => ((truce.a === a && truce.b === b) || (truce.a === b && truce.b === a)) && truce.until > state.day)
}

function addTruce({ state, a, b, until }: TruceRef): void {
	state.wars.truces = state.wars.truces.filter((truce) => !((truce.a === a && truce.b === b) || (truce.a === b && truce.b === a)))
	state.wars.truces.push({ a, b, until })
}

function recentlyLost({ state, empire }: EmpireRef): boolean {
	return state.wars.records.some((record) => {
		const side = record.members.find((member) => member.empire === empire)?.side
		if (side === undefined || record.outcome !== `${opposite(side)}-won`) return false
		return record.members.some((member) => member.side !== side && truceBetween({ state, a: empire, b: member.empire }))
	})
}

export const WAR_RECORDS = {
	opposite,
	members,
	participant,
	sideOf,
	leaderOf,
	goalOf,
	warsOf,
	between,
	find,
	opposed,
	syncPair,
	link,
	unlink,
	enroll,
	truceBetween,
	addTruce,
	recentlyLost,
}
