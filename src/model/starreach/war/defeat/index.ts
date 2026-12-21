import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { ROSTER } from "@/model/starreach/armies/roster"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { SUBJECTS } from "@/model/starreach/diplomacy/subjects"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import type { EmpireRef, StepRef } from "@/model/starreach/war/defeat/types"
import { WAR_PEACE } from "@/model/starreach/war/peace"
import { WAR_RECORDS } from "@/model/starreach/war/records"

function leaveWars({ state, empire }: EmpireRef): void {
	for (const war of WAR_RECORDS.warsOf({ state, empire })) {
		const side = WAR_RECORDS.sideOf({ war, empire })!
		if (WAR_RECORDS.leaderOf({ war, side }) === empire) {
			WAR_PEACE.settle({ state, war, winner: WAR_RECORDS.opposite(side), how: "eliminated" })
			continue
		}
		war.participants = war.participants.filter((entry) => entry.empire !== empire)
		for (const other of WAR_RECORDS.members({ war, side: WAR_RECORDS.opposite(side) })) WAR_RECORDS.syncPair({ state, a: empire, b: other })
	}
}

function strip({ state, empire }: EmpireRef): void {
	for (const fleet of state.fleets.fleets.filter((entry) => entry.empire === empire)) FLEETS.remove({ state, fleet })
	SHIPS.refreshUpkeep({ state, empire })
	ROSTER.destroy({ state, armies: state.armies.armies.filter((army) => army.empire === empire) })
	for (const record of SUBJECT_RECORDS.ofOverlord({ state, overlord: empire })) SUBJECTS.release({ state, subject: record.subject })
	SUBJECTS.release({ state, subject: empire })
	state.relations.relations = state.relations.relations.filter((relation) => relation.from !== empire && relation.to !== empire)
	state.claims = state.claims.filter((claim) => claim.claimant !== empire && claim.owner !== empire)
}

function eliminate({ state, empire }: EmpireRef): void {
	leaveWars({ state, empire })
	strip({ state, empire })
	state.wars.eliminated.push(empire)
}

function month({ state }: StepRef): void {
	const owners = new Set<number>()
	for (const owner of state.galaxy.systemOwner) if (owner >= 0) owners.add(owner)
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (!owners.has(empire) && !ACTOR_ROSTER.holdsNoTerritory({ state, empire }) && !state.wars.eliminated.includes(empire)) eliminate({ state, empire })
	}
}

export const WAR_DEFEAT = { month }
