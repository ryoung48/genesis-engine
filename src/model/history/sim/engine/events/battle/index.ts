import { ECONOMY } from "@/model/history/sim/engine/economy"
import { CONQUEST } from "@/model/history/sim/engine/events/battle/conquest"
import { BATTLE_KIND } from "@/model/history/sim/engine/events/battle/kind"
import type {
	ArrivalParams,
	BattleTarget,
	FindInvasionTargetParams,
	FindReconquestTargetParams,
	ResolveTargetParams,
	RunBattleParams,
	RunNavalParams,
} from "@/model/history/sim/engine/events/battle/types"
import { PEACE } from "@/model/history/sim/engine/events/peace"
import { SIEGE } from "@/model/history/sim/engine/events/siege"
import { MILITARY } from "@/model/history/sim/engine/military"
import { COALITION } from "@/model/history/sim/engine/military/coalition"
import { NAVY } from "@/model/history/sim/engine/military/navy"
import { STATE } from "@/model/history/sim/engine/state"
import { STATE_CLOCK } from "@/model/history/sim/engine/state/clock"
import { TECH_EFFECTS } from "@/model/history/sim/engine/tech-effects"
import { TERRAIN } from "@/model/history/sim/engine/terrain"

function findInvasionTarget({
	state,
	war,
	rng,
}: FindInvasionTargetParams): number | null {
	const attackerProvinces = STATE.getNationProvinces({
		state,
		root: war.attacker,
	})
	const occupied = STATE.occupiedLand({ state, war })
	const covered = new Set(occupied)
	const attackerTerritory = new Set([...attackerProvinces, ...occupied])
	const defenderProvinces = STATE.getNationProvinces({
		state,
		root: war.defender,
	})

	const candidates = defenderProvinces.filter((p) => {
		if (covered.has(p)) return false
		const neighbors = STATE.getProvinceNeighbors({ state, p })
		return neighbors.some((nb) => attackerTerritory.has(nb))
	})

	if (candidates.length === 0) return null
	if (war.front < 0) return rng.shuffle(candidates)[0]
	const beside = new Set(STATE.getProvinceNeighbors({ state, p: war.front }))
	const adjacent = candidates.filter((p) => beside.has(p))
	if (adjacent.length > 0) return rng.shuffle(adjacent)[0]
	let nearest = candidates[0]
	let best = Number.POSITIVE_INFINITY
	for (const p of candidates) {
		const distance = STATE.provinceDistanceSq({ state, a: war.front, b: p })
		if (distance < best) {
			best = distance
			nearest = p
		}
	}
	return nearest
}

function arrival({ state, war, attacker, province }: ArrivalParams): number {
	const days = TECH_EFFECTS.marchDays({
		distanceKm: STATE.provinceDistanceKm({
			state,
			a: war.front < 0 ? attacker : war.front,
			b: province,
		}),
		techLevel: ECONOMY.realmTechLevel({ state, p: attacker }),
	})
	return war.frontTime + days * STATE_CLOCK.dayMs
}

// The defender goes for the seat: a child retaken under a held seat would stay
// covered through it.
function findReconquestTarget({
	state,
	war,
}: FindReconquestTargetParams): number | null {
	const covered = new Set(STATE.occupiedLand({ state, war }))
	return (
		war.occupied.findLast((p) => {
			if (state.occupationCurrent[p] !== war.idx || !covered.has(p))
				return false
			const parent = state.parentCurrent[p]
			return parent === war.defender || !covered.has(parent)
		}) ?? null
	)
}

function targetFor({
	state,
	war,
	attacker,
	rng,
}: ResolveTargetParams): number | null {
	return attacker === war.attacker
		? findInvasionTarget({ state, war, rng })
		: findReconquestTarget({ state, war })
}

// Occupation and sovereignty can change between queueing and fighting, so the
// queued attacker's target is found when the battle runs; if it has none, the
// other side takes the initiative.
function resolveTarget({
	state,
	war,
	attacker,
	rng,
}: ResolveTargetParams): BattleTarget | null {
	const defender = attacker === war.attacker ? war.defender : war.attacker
	const target = targetFor({ state, war, attacker, rng })
	if (target !== null) return { attacker, defender, province: target }
	const swapped = targetFor({ state, war, attacker: defender, rng })
	if (swapped === null) return null
	return { attacker: defender, defender: attacker, province: swapped }
}

function runNaval({
	state,
	war,
	attacker,
	defender,
	province,
	rng,
}: RunNavalParams): void {
	const waterBody = state.provinceWaterBody[province]
	const result = MILITARY.fightNaval({
		state,
		war,
		eventAttacker: attacker,
		waterBody,
		rng,
	})
	if (result === null) {
		STATE.queueBattleEvent({
			state,
			warIdx: war.idx,
			attacker,
			time: state.time + STATE.deltaMonth(1),
		})
		return
	}
	CONQUEST.apply({
		state,
		war,
		attacker,
		defender,
		province,
		attackerWon: result.attackerWon,
		outcome: result.outcome,
		loserLossShare: result.attackerWon
			? result.defenderLossShare
			: result.attackerLossShare,
		occupies: false,
		sack: false,
		rng,
		record: () => {
			state.events.push({
				tag: "battle",
				time: state.time,
				data: {
					war: war.idx,
					kind: "naval",
					ambusher: "none",
					province,
					waterBody,
					attacker,
					defender,
					winner: result.attackerWon ? attacker : defender,
					result: result.outcome,
					initialResult: result.initialOutcome,
					preBattleWinProbability: result.preBattleWinProbability,
					powerShare: result.powerShare,
					attackerShips: result.attackerShips,
					defenderShips: result.defenderShips,
					attackerShipsLost: result.attackerShipsLost,
					defenderShipsLost: result.defenderShipsLost,
					attackerCrew: Math.round(result.attackerCrew),
					defenderCrew: Math.round(result.defenderCrew),
					crewDeaths: Math.round(result.crewDeaths),
					deployedNations: result.deployedNations,
					deployedTroops: result.deployedShips,
					deployedRelations: result.deployedRelations,
					deployedRoles: result.deployedRoles,
					attackerLosses: 100 * result.attackerLossShare,
					defenderLosses: 100 * result.defenderLossShare,
				},
			})
		},
	})
}

function runBattle({
	state,
	warIdx,
	eventAttacker,
	rng,
}: RunBattleParams): void {
	const war = state.wars[warIdx]
	if (war.endTime !== undefined || war.siege !== null) return

	if (
		!STATE.isSovereign({ state, p: war.attacker }) ||
		!STATE.isSovereign({ state, p: war.defender })
	) {
		PEACE.conclude({ state, war, rng, reason: "not sovereign" })
		return
	}

	if (CONQUEST.settle({ state, war, rng })) return

	const battle = resolveTarget({ state, war, attacker: eventAttacker, rng })
	if (battle === null) {
		PEACE.conclude({ state, war, rng, reason: "no target" })
		return
	}
	const { attacker, defender, province: target } = battle
	const arrives = arrival({ state, war, attacker, province: target })
	if (state.time < arrives) {
		STATE.queueBattleEvent({
			state,
			warIdx,
			attacker: eventAttacker,
			time: arrives,
		})
		return
	}
	COALITION.refresh({ state, war })

	const siege = SIEGE.prepare({ state, war, attacker, province: target })
	const waterBody = state.provinceWaterBody[target]
	const navalEligible =
		waterBody >= 0 &&
		MILITARY.reachingShips({ state, war, side: "attacker", waterBody }) > 0 &&
		MILITARY.reachingShips({ state, war, side: "defender", waterBody }) > 0
	const { kind, ambusher } = BATTLE_KIND.choose({
		state,
		province: target,
		siegeEligible: siege !== null,
		navalEligible,
		portShare:
			(NAVY.exposure({ state, nation: war.attacker }).ports +
				NAVY.exposure({ state, nation: war.defender }).ports) /
			2,
		rng,
	})
	if (kind === "siege" && siege !== null) {
		SIEGE.begin({ state, war, siege })
		return
	}
	if (kind === "naval") {
		runNaval({ state, war, attacker, defender, province: target, rng })
		return
	}
	const terrain = TERRAIN.battlefield({ state, p: target })
	const modifiers = BATTLE_KIND.modifiers({ kind, ambusher, terrain })
	const result = MILITARY.fight({
		state,
		war,
		eventAttacker: attacker,
		attackerMultiplier: modifiers.attackerMultiplier,
		defenderMultiplier: modifiers.defenderMultiplier,
		rng,
	})
	if (result.outcome === "empty") {
		PEACE.conclude({ state, war, rng, reason: "no troops" })
		return
	}
	war.front = target
	war.frontTime = state.time
	CONQUEST.apply({
		state,
		war,
		attacker,
		defender,
		province: target,
		attackerWon: result.attackerWon,
		outcome: result.outcome,
		loserLossShare: result.attackerWon
			? result.defenderLossShare
			: result.attackerLossShare,
		occupies: true,
		sack: false,
		rng,
		record: (loot) => {
			state.events.push({
				tag: "battle",
				time: state.time,
				data: {
					war: war.idx,
					kind,
					ambusher,
					province: target,
					attacker,
					defender,
					winner: result.attackerWon ? attacker : defender,
					result: result.outcome,
					initialResult: result.initialOutcome,
					preBattleWinProbability: result.preBattleWinProbability,
					powerShare: result.powerShare,
					topography: terrain.topography,
					vegetation: terrain.vegetation,
					waterTarget: terrain.water,
					terrainDefense: terrain.defense,
					loserShortfall: result.loserShortfall,
					attackerArmy: Math.round(result.attackerArmy),
					defenderArmy: Math.round(result.defenderArmy),
					attackerDeployed: Math.round(result.attackerDeployed),
					defenderDeployed: Math.round(result.defenderDeployed),
					...MILITARY.deploymentData({
						state,
						war,
						attackerSide: attacker === war.attacker ? "attacker" : "defender",
					}),
					attackerLosses: 100 * result.attackerLossShare,
					defenderLosses: 100 * result.defenderLossShare,
					plunder: loot,
				},
			})
		},
	})
}

export const BATTLE = {
	runBattle,
}
