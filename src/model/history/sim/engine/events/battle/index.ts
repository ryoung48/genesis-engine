import { ECONOMY } from "@/model/history/sim/engine/economy"
import { CONQUEST } from "@/model/history/sim/engine/events/battle/conquest"
import { BATTLE_KIND } from "@/model/history/sim/engine/events/battle/kind"
import type {
	ArrivalParams,
	BattleTarget,
	CampParams,
	FindInvasionTargetParams,
	FindReconquestTargetParams,
	InterceptedParams,
	Reachable,
	ReachableParams,
	ResolveTargetParams,
	RunBattleParams,
	RunNavalParams,
	SettleCampsParams,
} from "@/model/history/sim/engine/events/battle/types"
import { PEACE } from "@/model/history/sim/engine/events/peace"
import { SIEGE } from "@/model/history/sim/engine/events/siege"
import { MILITARY } from "@/model/history/sim/engine/military"
import { COALITION } from "@/model/history/sim/engine/military/coalition"
import { NAVY } from "@/model/history/sim/engine/military/navy"
import { PASSAGE } from "@/model/history/sim/engine/military/passage"
import { STATE } from "@/model/history/sim/engine/state"
import { STATE_CLOCK } from "@/model/history/sim/engine/state/clock"
import { TECH_EFFECTS } from "@/model/history/sim/engine/tech-effects"
import { TERRAIN } from "@/model/history/sim/engine/terrain"

const INTERCEPTION_CHANCE = 0.5

// The provinces a side's army can get to from where it stands: on foot, or
// aboard a fleet that reaches the ocean between.
function reachable({ state, war, side, provinces }: ReachableParams): number[] {
	const from = camp({ war, side })
	return provinces.filter(
		(target) =>
			PASSAGE.reaches({ state, war, side, from, target }) &&
			PASSAGE.carried({ state, war, side, site: target }) > 0,
	)
}

function camp({ war, side }: CampParams): number {
	const home = side === "attacker" ? war.attacker : war.defender
	return war.camps[side] < 0 ? home : war.camps[side]
}

function intercepted({
	state,
	war,
	side,
	passage,
	rng,
}: InterceptedParams): boolean {
	const enemy = side === "attacker" ? "defender" : "attacker"
	return (
		MILITARY.reachingShips({
			state,
			war,
			side: enemy,
			waterBody: passage.waterBody,
		}) > 0 && rng.random() < INTERCEPTION_CHANCE
	)
}

// The beaten side of a landing goes back aboard; other armies stay on the field.
function settleCamps({
	war,
	attacker,
	province,
	passage,
	attackerWon,
	defended,
}: SettleCampsParams): void {
	const side = attacker === war.attacker ? "attacker" : "defender"
	war.camps[side] =
		!attackerWon && passage.embark >= 0 ? passage.embark : province
	if (defended)
		war.camps[side === "attacker" ? "defender" : "attacker"] = province
}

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

	const bordering = defenderProvinces.filter((p) => {
		if (covered.has(p)) return false
		const neighbors = STATE.getProvinceNeighbors({ state, p })
		return neighbors.some((nb) => attackerTerritory.has(nb))
	})

	const candidates = reachable({
		state,
		war,
		side: "attacker",
		provinces: bordering,
	})
	if (candidates.length === 0) return null
	if (war.landing && candidates.includes(war.landing.province))
		return war.landing.province
	const from = war.camps.attacker
	if (from < 0) return rng.shuffle(candidates)[0]
	const beside = new Set(STATE.getProvinceNeighbors({ state, p: from }))
	const adjacent = candidates.filter((p) => beside.has(p))
	if (adjacent.length > 0) return rng.shuffle(adjacent)[0]
	let nearest = candidates[0]
	let best = Number.POSITIVE_INFINITY
	for (const p of candidates) {
		const distance = STATE.provinceDistanceSq({ state, a: from, b: p })
		if (distance < best) {
			best = distance
			nearest = p
		}
	}
	return nearest
}

function arrival({ state, war, attacker, passage }: ArrivalParams): number {
	const days = PASSAGE.days({
		passage,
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
		reachable({
			state,
			war,
			side: "defender",
			provinces: war.occupied.filter((p) => {
				if (state.occupationCurrent[p] !== war.idx || !covered.has(p))
					return false
				const parent = state.parentCurrent[p]
				return parent === war.defender || !covered.has(parent)
			}),
		}).at(-1) ?? null
	)
}

function targetFor({
	state,
	war,
	attacker,
	rng,
}: ResolveTargetParams): Reachable | null {
	const invading = attacker === war.attacker
	const province = invading
		? findInvasionTarget({ state, war, rng })
		: findReconquestTarget({ state, war })
	if (province === null) return null
	const from = camp({ war, side: invading ? "attacker" : "defender" })
	const passage = PASSAGE.route({ state, war, from, target: province })
	return passage && { province, passage }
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
	if (target !== null) return { attacker, defender, ...target }
	const swapped = targetFor({ state, war, attacker: defender, rng })
	if (swapped === null) return null
	return { attacker: defender, defender: attacker, ...swapped }
}

function runNaval({
	state,
	war,
	attacker,
	defender,
	province,
	passage,
	intercepted: caught,
	rng,
}: RunNavalParams): void {
	const side = attacker === war.attacker ? "attacker" : "defender"
	const waterBody = caught
		? passage.waterBody
		: state.provinceWaterBody[province]
	const site = caught ? passage.landing : province
	const aboard = caught
		? MILITARY.totalTroops(
				MILITARY.coalition({ state, war, side, excluded: {}, site: province })
					.members,
			)
		: 0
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
	const loserLossShare = result.attackerWon
		? result.defenderLossShare
		: result.attackerLossShare
	const drowned = caught
		? MILITARY.drown({
				state,
				war,
				side,
				site: province,
				share: result.attackerLossShare,
			})
		: 0
	const through =
		caught &&
		result.attackerShipsLost < result.attackerShips &&
		(result.attackerWon || result.outcome === "inconclusive")
	const record = () => {
		state.events.push({
			tag: "battle",
			time: state.time,
			data: {
				war: war.idx,
				kind: "naval",
				ambusher: "none",
				province: site,
				embark: caught ? passage.embark : -1,
				landing: caught ? passage.landing : -1,
				aboard: Math.round(aboard),
				drowned: Math.round(drowned),
				through,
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
	}
	if (through) {
		record()
		CONQUEST.score({
			war,
			winner: result.attackerWon ? attacker : defender,
			outcome: result.outcome,
			loserLossShare,
			occupies: false,
		})
		war.landing = { attacker, province }
		STATE.queueBattleEvent({
			state,
			warIdx: war.idx,
			attacker,
			time: state.time + TECH_EFFECTS.landingDays * STATE_CLOCK.dayMs,
		})
		return
	}
	if (caught) {
		state.navalTotals.turnedBack++
		war.camps[side] = passage.embark
		war.frontTime = state.time
	}
	CONQUEST.apply({
		state,
		war,
		attacker,
		defender,
		province,
		attackerWon: result.attackerWon,
		outcome: result.outcome,
		loserLossShare,
		occupies: false,
		sack: false,
		rng,
		record,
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
	const { attacker, defender, province: target, passage } = battle
	const ashore =
		war.landing?.attacker === attacker && war.landing.province === target
	war.landing = null
	const arrives = arrival({ state, war, ...battle })
	if (!ashore && state.time < arrives) {
		STATE.queueBattleEvent({
			state,
			warIdx,
			attacker: eventAttacker,
			time: arrives,
		})
		return
	}
	COALITION.refresh({ state, war })

	const side = attacker === war.attacker ? "attacker" : "defender"
	const crossed = passage.embark >= 0
	if (crossed && !ashore) {
		state.navalTotals.crossings++
		if (intercepted({ state, war, side, passage, rng })) {
			state.navalTotals.intercepted++
			runNaval({ state, war, ...battle, intercepted: true, rng })
			return
		}
	}
	const siege = SIEGE.prepare({
		state,
		war,
		attacker,
		province: target,
		embark: passage.embark,
		landing: passage.landing,
	})
	const waterBody = state.provinceWaterBody[target]
	const navalEligible =
		!crossed &&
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
		runNaval({ state, war, ...battle, intercepted: false, rng })
		return
	}
	const terrain = TERRAIN.battlefield({ state, p: target })
	const modifiers = BATTLE_KIND.modifiers({ kind, ambusher, terrain })
	const result = MILITARY.fight({
		state,
		war,
		eventAttacker: attacker,
		site: target,
		attackerMultiplier: modifiers.attackerMultiplier,
		defenderMultiplier: modifiers.defenderMultiplier,
		rng,
	})
	if (result.outcome === "empty") {
		PEACE.conclude({ state, war, rng, reason: "no troops" })
		return
	}
	settleCamps({
		war,
		...battle,
		attackerWon: result.attackerWon,
		defended: result.defenderArmy >= 1,
	})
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
					embark: passage.embark,
					landing: passage.landing,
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
						attackerSide: side,
						site: target,
						present: { attacker: 0, defender: 0 },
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
