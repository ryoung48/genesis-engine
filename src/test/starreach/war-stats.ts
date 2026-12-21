import { ARMIES } from "@/model/starreach/armies"
import { ROSTER } from "@/model/starreach/armies/roster"
import type { GameState } from "@/model/starreach/state/types"
import { WAR_EXHAUSTION } from "@/model/starreach/war/exhaustion"
import { WAR_RECORDS } from "@/model/starreach/war/records"

export type WarMeans = {
	started: number
	ended: number
	active: number
	meanDurationDays: number
	attackersWon: number
	defendersWon: number
	statusQuo: number
	agreed: number
	forced: number
	eliminatedEnds: number
	systemsTransferred: number
	systemsReturned: number
	coloniesTransferred: number
	subjugated: number
	released: number
	humiliations: number
	eliminated: number
	truces: number
	meanActiveExhaustion: number
	occupiedSystems: number
	occupiedColonies: number
	warships: number
	assaultArmies: number
	declaredLogged: number
	declaredRejected: number
	offersAccepted: number
	offersRejected: number
}

function mean(values: number[]): number {
	return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length
}

function logged(state: GameState, kind: string, accepted: boolean): number {
	return state.log.filter((entry) => entry.kind === kind && entry.accepted === accepted).length
}

export function warMeans(state: GameState): WarMeans {
	const records = state.wars.records
	const exhaustion = state.wars.active.flatMap((war) => war.participants.map((entry) => WAR_EXHAUSTION.of({ state, war, empire: entry.empire })))
	let assaultArmies = 0
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) assaultArmies += ROSTER.assaultCount({ state, empire })
	return {
		started: state.wars.nextId,
		ended: records.length,
		active: state.wars.active.length,
		meanDurationDays: mean(records.map((record) => record.end - record.start)),
		attackersWon: records.filter((record) => record.outcome === "attackers-won").length,
		defendersWon: records.filter((record) => record.outcome === "defenders-won").length,
		statusQuo: records.filter((record) => record.outcome === "status-quo").length,
		agreed: records.filter((record) => record.how === "agreed").length,
		forced: records.filter((record) => record.how === "forced").length,
		eliminatedEnds: records.filter((record) => record.how === "eliminated").length,
		systemsTransferred: records.reduce((sum, record) => sum + record.systemsTransferred, 0),
		systemsReturned: records.reduce((sum, record) => sum + record.systemsReturned, 0),
		coloniesTransferred: records.reduce((sum, record) => sum + record.coloniesTransferred, 0),
		subjugated: records.filter((record) => record.subjugated).length,
		released: records.filter((record) => record.released).length,
		humiliations: state.wars.humiliations.length,
		eliminated: state.wars.eliminated.length,
		truces: state.wars.truces.length,
		meanActiveExhaustion: mean(exhaustion),
		occupiedSystems: state.territory.occupied.length,
		occupiedColonies: ARMIES.occupations({ state }).length,
		warships: state.fleets.fleets.filter((fleet) => fleet.role === "military").reduce((sum, fleet) => sum + fleet.ships.length, 0),
		assaultArmies,
		declaredLogged: logged(state, "declare-war", true),
		declaredRejected: logged(state, "declare-war", false),
		offersAccepted: logged(state, "offer-peace", true),
		offersRejected: logged(state, "offer-peace", false),
	}
}

export function checkWars(state: GameState): void {
	for (const war of state.wars.active) {
		const attackers = WAR_RECORDS.members({ war, side: "attackers" })
		const defenders = WAR_RECORDS.members({ war, side: "defenders" })
		if (attackers.length === 0 || defenders.length === 0) throw new Error(`war ${war.id} has an empty side`)
		if (attackers.some((empire) => defenders.includes(empire))) throw new Error(`war ${war.id} has an empire on both sides`)
	}
	for (const entry of state.territory.occupied) {
		const owner = state.galaxy.systemOwner[entry.system]!
		if (owner !== entry.owner) throw new Error(`occupied system ${entry.system} changed owner`)
		if (WAR_RECORDS.between({ state, a: entry.owner, b: entry.occupier }).length === 0) throw new Error(`system ${entry.system} occupied outside a war`)
	}
	for (const colony of state.colonies) {
		if (colony.occupier < 0) continue
		if (WAR_RECORDS.between({ state, a: colony.empire, b: colony.occupier }).length === 0) throw new Error(`colony ${colony.id} occupied outside a war`)
	}
	for (const empire of state.wars.eliminated) {
		if (state.galaxy.systemOwner.includes(empire)) throw new Error(`eliminated empire ${empire} still owns systems`)
	}
}
