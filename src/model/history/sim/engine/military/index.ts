import { DERIVE } from "@/model/history/sim/engine/derive"
import { ECONOMY } from "@/model/history/sim/engine/economy"
import { TREASURY_BUDGET } from "@/model/history/sim/engine/economy/treasury-budget"
import { FIELDS } from "@/model/history/sim/engine/fields"
import { RELATION_CODE } from "@/model/history/sim/engine/fields/relation-code"
import { COALITION } from "@/model/history/sim/engine/military/coalition"
import { COMMITMENT } from "@/model/history/sim/engine/military/commitment"
import { NAVY } from "@/model/history/sim/engine/military/navy"
import { PASSAGE } from "@/model/history/sim/engine/military/passage"
import type { FleetParams } from "@/model/history/sim/engine/military/passage/types"
import { RECRUITMENT } from "@/model/history/sim/engine/military/recruitment"
import type {
	ForceParams,
	RecruitmentTargets,
} from "@/model/history/sim/engine/military/recruitment/types"
import { ARMY_STRENGTH } from "@/model/history/sim/engine/military/strength"
import type {
	ApplyLossesParams,
	ApplyTroopLossesParams,
	AttendParams,
	BattleDeployments,
	BattleOutcome,
	BattleResult,
	CapTroopsParams,
	CasualtiesParams,
	ClashParams,
	ClashResult,
	Coalition,
	CoalitionMember,
	CoalitionParams,
	DeploymentDataParams,
	DeploymentsOfParams,
	DrownParams,
	FightParams,
	ForceShareParams,
	LeadRelationsParams,
	LossShareParams,
	MemberDeploymentsParams,
	MemberRolesParams,
	MobilizeParams,
	NationParams,
	NavalBattleResult,
	NavalFightParams,
	PlunderParams,
	RaidOdds,
	RaidOddsParams,
	RaidParams,
	RaidResult,
	RebellionPreview,
	RebellionThreatParams,
	RecordArmiesParams,
	RuralDeathsParams,
	SideMembersParams,
	ThreatForceParams,
	ThreatParams,
	WholeShipsParams,
} from "@/model/history/sim/engine/military/types"
import { STATE } from "@/model/history/sim/engine/state"
import { STATE_TITLES } from "@/model/history/sim/engine/state/titles"
import { TECH_EFFECTS } from "@/model/history/sim/engine/tech-effects"
import { MATH } from "@/model/shared/math/core"

const DEFENDER_BONUS = 1.2

const LOSS_BASE = 0.1

const LOSS_CAP = 0.6

const BATTLE_EXPONENT = 3

const RAID_EXPONENT = 2

const ROLL_EPSILON = 1e-12

const BATTLE_LOSS_SCALE = 0.2

const BATTLE_LOSS_EXPONENT = 1.5

const INCONCLUSIVE_MARGIN = 0.2

const DECISIVE_MARGIN = 0.9

const ROUT_MARGIN_WEIGHT = 0.15

const ROUT_SHORTFALL_WEIGHT = 0.2

const ROUT_MIDPOINT = 0.4

const ROUT_STEEPNESS = 20

const LAND_ENGAGEMENT = {
	lossScale: BATTLE_LOSS_SCALE,
	pursuit: { min: 0.05, max: 0.2 },
}

const NAVAL_ENGAGEMENT = {
	lossScale: 0.1,
	pursuit: { min: 0.3, max: 0.7 },
}

const CREW_DEATH_SHARE = 0.4

const NOBODY = { attacker: 0, defender: 0 }

const MIN_FORCE = 1

const SUBJECT_LEVY_SHARE = 0.9

const LEAGUE_SHARE = 0.25

const PLUNDER_OUTPUT_SHARE = 0.03

const PLUNDER_TREASURY_SHARE = 0.2

const PLUNDER_COOLDOWN_YEARS = 5

const RAID_PARTY_SHARE = 0.25

const RESPONSE_SHARE = 0.15

function realmTechLevel({ state, nation }: NationParams): number {
	return ECONOMY.realmTechLevel({ state, p: nation })
}

function quality({ state, nation }: NationParams): number {
	return TECH_EFFECTS.battleQuality({
		techLevel: realmTechLevel({ state, nation }),
	})
}

function logistics({ state, nation }: NationParams): number {
	return TECH_EFFECTS.fieldArmyKnee({
		techLevel: realmTechLevel({ state, nation }),
	})
}

function attend({ state, nation, members }: AttendParams): CoalitionMember[] {
	const lead = members.find((member) => member.nation === nation)
	const scale = TECH_EFFECTS.logisticsScale({
		knee: Math.max(logistics({ state, nation }), lead ? lead.soldiers : 0),
		troops: totalTroops(members),
	})
	if (scale >= 1) return members
	return members.map((member) => ({
		...member,
		force: member.force * scale,
		soldiers: member.soldiers * scale,
	}))
}

function armySize({ state, nation }: NationParams): number {
	return COALITION.available({ state, nation })
}

function warDivisor({ state, nation }: NationParams): number {
	return 1 + DERIVE.provinceWars({ state, p: nation }).length
}

function previewMember({ state, nation }: NationParams): CoalitionMember {
	const divisor = warDivisor({ state, nation })
	return {
		nation,
		soldiers: state.armyCurrent[nation] / divisor,
		force: RECRUITMENT.strength({ state, nation }) / divisor,
	}
}

function fielded({ state, nation, soldiers }: ForceParams): CoalitionMember {
	return {
		nation,
		soldiers,
		force: RECRUITMENT.force({ state, nation, soldiers }),
	}
}

// Allies and vassals fighting beside a war's lead are at war too.
function atWar({ state, nation }: NationParams): boolean {
	return COMMITMENT.warsOf({ state, nation }).length > 0
}

function upkeep(params: NationParams): number {
	return RECRUITMENT.upkeep(params).army
}

function sideMembers({
	state,
	nation,
	type,
	target,
}: SideMembersParams): CoalitionMember[] {
	const members = [
		previewMember({ state, nation }),
		...COALITION.previewSide({
			state,
			war: null,
			leader: nation,
			side: type === "offensive" ? "attacker" : "defender",
			target,
		}).map((ally) => previewMember({ state, nation: ally })),
	]
	return attend({ state, nation, members })
}

function forceShare({ a, b, k }: ForceShareParams): number {
	return 1 / (1 + Math.exp(k * (Math.log(a) - Math.log(b))))
}

function capTroops({ members, limit }: CapTroopsParams): CoalitionMember[] {
	const total = totalTroops(members)
	if (total <= limit) return members
	const share = limit / total
	return members.map((member) => ({
		...member,
		force: member.force * share,
		soldiers: member.soldiers * share,
	}))
}

function threat({ state, attacker, defender }: ThreatParams): number {
	return forceShare({
		a: Math.max(
			MIN_FORCE,
			threatForce({
				state,
				members: capTroops({
					members: sideMembers({
						state,
						nation: attacker,
						type: "offensive",
						target: defender,
					}),
					limit: PASSAGE.reach({ state, nation: attacker, other: defender }),
				}),
			}),
		),
		b: Math.max(
			MIN_FORCE,
			threatForce({
				state,
				members: sideMembers({
					state,
					nation: defender,
					type: "defensive",
					target: attacker,
				}),
			}),
		),
		k: BATTLE_EXPONENT,
	})
}

function threatForce({ state, members }: ThreatForceParams): number {
	return members.reduce(
		(sum, { nation, force }) =>
			sum +
			force +
			(quality({ state, nation }) * NAVY.strength({ state, nation })) /
				warDivisor({ state, nation }),
		0,
	)
}

function targetStrength(targets: RecruitmentTargets): number {
	return ARMY_STRENGTH.of({
		soldiers: targets.army,
		share: targets.professionalShare,
	})
}

function rebellionPreview({
	state,
	overlord,
	subject,
}: RebellionThreatParams): RebellionPreview {
	const rebelProvinces = STATE.getNationProvinces({ state, root: subject })
	const excluded = new Set(rebelProvinces)
	const crownProvinces = STATE.getNationProvinces({
		state,
		root: overlord,
	}).filter((p) => !excluded.has(p))
	const rebel = RECRUITMENT.territoryTargets({
		state,
		nation: subject,
		provinces: rebelProvinces,
	})
	const crown = RECRUITMENT.territoryTargets({
		state,
		nation: overlord,
		provinces: crownProvinces,
	})
	const league = { army: 0, force: 0 }
	for (const vassal of STATE.getChildren({ state, p: overlord }))
		if (
			vassal !== subject &&
			STATE_TITLES.isDistrictSeat({ state, seat: vassal })
		) {
			const potential = RECRUITMENT.realmTargets({ state, nation: vassal })
			league.army += potential.army
			league.force += targetStrength(potential)
		}
	const existingWars = DERIVE.provinceWars({ state, p: overlord }).length
	const [crownShips, rebelShips] = NAVY.split({
		ships: NAVY.ships({ state, nation: overlord }),
		ports: [
			NAVY.portCount({ state, provinces: crownProvinces }),
			NAVY.portCount({ state, provinces: rebelProvinces }),
		],
	})
	const rebelQuality = quality({ state, nation: subject })
	const crownStrength = Math.max(
		MIN_FORCE,
		(quality({ state, nation: overlord }) *
			(targetStrength(crown) + crownShips * crown.crew)) /
			(1 + existingWars),
	)
	const rebelCount =
		(rebel.army + LEAGUE_SHARE * league.army) * SUBJECT_LEVY_SHARE
	const rebelStrength = Math.max(
		MIN_FORCE,
		rebelQuality *
			((targetStrength(rebel) + LEAGUE_SHARE * league.force) *
				SUBJECT_LEVY_SHARE *
				TECH_EFFECTS.logisticsScale({
					knee: Math.max(rebel.knee, rebel.army),
					troops: rebelCount,
				}) +
				rebelShips * rebel.crew),
	)
	return {
		crown,
		rebel,
		league,
		existingWars,
		crownShips,
		rebelShips,
		crownStrength,
		rebelStrength,
		threat: forceShare({
			a: crownStrength,
			b: rebelStrength,
			k: BATTLE_EXPONENT,
		}),
	}
}

function rebellionThreat(params: RebellionThreatParams): number {
	return rebellionPreview(params).threat
}

function coalition({
	state,
	war,
	side,
	excluded,
	site,
}: CoalitionParams): Coalition {
	const nation = side === "attacker" ? war.attacker : war.defender
	let intended = 0
	const members = COALITION.sideMembers({ war, side }).map((participant) => {
		const share = COMMITMENT.fraction({ state, nation: participant, war })
		intended += (war.entry[participant] ?? 0) * share
		return fielded({
			state,
			nation: participant,
			soldiers: Math.max(
				0,
				state.armyCurrent[participant] * share - (excluded[participant] ?? 0),
			),
		})
	})
	const deployed = totalTroops(members)
	const shortfall =
		intended > 0
			? MATH.clamp({ value: 1 - deployed / intended, lo: 0, hi: 1 })
			: 0
	return {
		members: attend({
			state,
			nation,
			members: capTroops({
				members,
				limit: PASSAGE.carried({ state, war, side, site }),
			}),
		}),
		shortfall,
	}
}

function lossShare({ ratio, multiplier, rng }: LossShareParams): number {
	return MATH.clamp({
		value: LOSS_BASE * ratio * multiplier * rng.uniform(0.7, 1.3),
		lo: 0,
		hi: LOSS_CAP,
	})
}

function totalForce(members: CoalitionMember[]): number {
	return members.reduce((sum, member) => sum + member.force, 0)
}

function totalTroops(members: CoalitionMember[]): number {
	return members.reduce((sum, member) => sum + member.soldiers, 0)
}

function casualties({ members, losses }: CasualtiesParams) {
	const total = totalTroops(members)
	const result: ApplyTroopLossesParams["losses"] = {}
	if (total <= 0 || losses <= 0) return result
	const share = Math.min(1, losses / total)
	for (const member of members) result[member.nation] = member.soldiers * share
	return result
}
function applyLosses({ state, war, members, losses }: ApplyLossesParams): void {
	applyTroopLosses({ state, war, losses: casualties({ members, losses }) })
}
function applyTroopLosses({
	state,
	losses,
	war,
}: ApplyTroopLossesParams): ApplyTroopLossesParams["losses"] {
	const applied: ApplyTroopLossesParams["losses"] = {}
	for (const [id, requested] of Object.entries(losses)) {
		const nation = Number(id)
		const held = state.armyCurrent[nation]
		const loss = Math.max(
			0,
			Math.min(
				held,
				war ? COMMITMENT.soldiers({ state, nation, war }) : held,
				requested,
			),
		)
		if (loss <= 0) continue
		state.armyCurrent[nation] -= loss
		state.militaryTotals.casualties += loss
		applied[nation] = loss
		killRural({ state, nation, deaths: loss })
	}
	return applied
}

function killRural({ state, nation, deaths }: RuralDeathsParams): void {
	const provinces = STATE.getNationProvinces({ state, root: nation })
	const rural = provinces.reduce((sum, p) => sum + state.popRuralCurrent[p], 0)
	if (rural <= 0) return
	const scale = Math.max(0, 1 - deaths / rural)
	ECONOMY.invalidateRealm({ state, provinces })
	for (const p of provinces) state.popRuralCurrent[p] *= scale
}

function battleOutcome(margin: number): BattleOutcome {
	if (margin < INCONCLUSIVE_MARGIN) return "inconclusive"
	return margin < DECISIVE_MARGIN ? "normal" : "decisive"
}

function memberDeployments({
	state,
	war,
	side,
	nations,
	site,
	present,
}: MemberDeploymentsParams): CoalitionMember[] {
	return capTroops({
		members: nations.map((nation) =>
			fielded({
				state,
				nation,
				soldiers: COMMITMENT.soldiers({ state, nation, war }),
			}),
		),
		limit: Math.max(present, PASSAGE.carried({ state, war, side, site })),
	})
}

function leadRelations({ state, coalitions }: LeadRelationsParams): number[] {
	return coalitions.flatMap(({ members }) =>
		members.map((member) =>
			member.nation === members[0].nation
				? -1
				: RELATION_CODE[
						STATE.getRelation({
							state,
							a: members[0].nation,
							b: member.nation,
						})
					],
		),
	)
}

function memberRoles({
	war,
	coalitions,
}: MemberRolesParams): ("backer" | null)[] {
	return coalitions.flatMap(({ members }) =>
		members.map((member) =>
			war.backers.includes(member.nation) ? "backer" : null,
		),
	)
}

function deploymentsOf({
	state,
	war,
	attackerSide,
	attackers,
	defenders,
	site,
	present,
}: DeploymentsOfParams): BattleDeployments {
	const defenderSide = attackerSide === "attacker" ? "defender" : "attacker"
	const attacking = memberDeployments({
		state,
		war,
		side: attackerSide,
		nations: attackers.members.map((member) => member.nation),
		site,
		present: present[attackerSide],
	})
	const defending = memberDeployments({
		state,
		war,
		side: defenderSide,
		nations: defenders.members.map((member) => member.nation),
		site,
		present: present[defenderSide],
	})
	return {
		attackerDeployed: totalTroops(attacking),
		defenderDeployed: totalTroops(defending),
		deployments: [...attacking, ...defending],
		relations: leadRelations({ state, coalitions: [attackers, defenders] }),
		roles: memberRoles({ war, coalitions: [attackers, defenders] }),
	}
}

function recordArmies({ state }: RecordArmiesParams): void {
	for (let p = 0; p < state.P; p++)
		if (!state.desolate[p] && STATE.isSovereign({ state, p }))
			state.armySizeCurrent[p] = armySize({ state, nation: p })
}

function navalBases({ state, war }: MobilizeParams) {
	const attacker = PASSAGE.base({ state, war, side: "attacker" })
	const defender = PASSAGE.base({ state, war, side: "defender" })
	return {
		attackerShips: attacker.ships,
		attackerPort: attacker.port,
		defenderShips: defender.ships,
		defenderPort: defender.port,
	}
}

function mobilize({ state, war }: MobilizeParams): void {
	COALITION.refresh({ state, war })
	state.events.push({
		tag: "war mobilized",
		time: state.time,
		data: {
			war: war.idx,
			...deploymentData({
				state,
				war,
				attackerSide: "attacker",
				site: -1,
				present: NOBODY,
			}),
			...navalBases({ state, war }),
		},
	})
}

function deploymentData({
	state,
	war,
	attackerSide,
	site,
	present,
}: DeploymentDataParams) {
	const [attackers, defenders] = (
		attackerSide === "attacker"
			? (["attacker", "defender"] as const)
			: (["defender", "attacker"] as const)
	).map((side) => ({
		members: memberDeployments({
			state,
			war,
			side,
			nations: COALITION.sideMembers({ war, side }),
			site,
			present: present[side],
		}),
		shortfall: 0,
	}))
	const data = deploymentsOf({
		state,
		war,
		attackerSide,
		attackers,
		defenders,
		site,
		present,
	})
	return {
		deployedNations: data.deployments.map((member) => member.nation),
		deployedTroops: data.deployments.map((member) => member.soldiers),
		deployedRelations: data.relations,
		deployedRoles: data.roles,
	}
}

function clash({
	attackers,
	defenders,
	attackerShortfall,
	defenderShortfall,
	attackerMultiplier,
	defenderMultiplier,
	lossScale,
	pursuit: pursuitRange,
	rng,
}: ClashParams): ClashResult {
	const attackerArmy = totalTroops(attackers)
	const defenderArmy = totalTroops(defenders)
	const attackerForce = totalForce(attackers) * attackerMultiplier
	const defenderForce = totalForce(defenders)
	if (attackerArmy <= 0 || defenderArmy <= 0) {
		const outcome =
			attackerArmy <= 0 && defenderArmy <= 0 ? "empty" : "uncontested"
		const attackerWon = attackerArmy > 0
		return {
			outcome,
			initialOutcome: outcome,
			attackerWon,
			preBattleWinProbability: attackerWon ? 1 : 0,
			powerShare: attackerWon ? 1 : 0,
			attackerLosses: 0,
			defenderLosses: 0,
			loserShortfall: 0,
		}
	}
	const defended = defenderForce * defenderMultiplier
	const u = MATH.clamp({
		value: rng.random(),
		lo: ROLL_EPSILON,
		hi: 1 - ROLL_EPSILON,
	})
	const roll =
		Math.log(attackerForce / defended) + Math.log(u / (1 - u)) / BATTLE_EXPONENT
	const attackerWon = roll > 0
	const balance = 1 / (1 + Math.exp(-roll))
	const margin = Math.abs(roll)
	const attackerCasualties =
		attackerArmy * lossScale * (1 - balance) ** BATTLE_LOSS_EXPONENT
	const defenderCasualties =
		defenderArmy * lossScale * balance ** BATTLE_LOSS_EXPONENT
	const loserArmy = attackerWon ? defenderArmy : attackerArmy
	const loserCasualties = attackerWon ? defenderCasualties : attackerCasualties
	const loserShortfall = attackerWon ? defenderShortfall : attackerShortfall
	const routScore =
		loserCasualties / loserArmy +
		ROUT_MARGIN_WEIGHT * margin +
		ROUT_SHORTFALL_WEIGHT * loserShortfall
	const routed =
		rng.random() <
		1 / (1 + Math.exp(-ROUT_STEEPNESS * (routScore - ROUT_MIDPOINT)))
	const pursuit = routed
		? rng.uniform(pursuitRange.min, pursuitRange.max) *
			(loserArmy - loserCasualties)
		: 0
	const attackerLosses = attackerCasualties + (attackerWon ? 0 : pursuit)
	const defenderLosses = defenderCasualties + (attackerWon ? pursuit : 0)
	const initialOutcome = battleOutcome(margin)
	return {
		outcome: routed ? "rout" : initialOutcome,
		initialOutcome,
		attackerWon,
		preBattleWinProbability:
			1 - forceShare({ a: attackerForce, b: defended, k: BATTLE_EXPONENT }),
		powerShare: balance,
		attackerLosses,
		defenderLosses,
		loserShortfall,
	}
}

function fight({
	state,
	war,
	eventAttacker,
	site,
	attackerMultiplier,
	defenderMultiplier,
	rng,
}: FightParams): BattleResult {
	const attackerSide = eventAttacker === war.attacker ? "attacker" : "defender"
	const attackers = coalition({
		state,
		war,
		side: attackerSide,
		excluded: {},
		site,
	})
	const defenders = coalition({
		state,
		war,
		side: attackerSide === "attacker" ? "defender" : "attacker",
		excluded: {},
		site,
	})
	const attackerArmy = totalTroops(attackers.members)
	const defenderArmy = totalTroops(defenders.members)
	const result = clash({
		attackers: attackers.members,
		defenders: defenders.members,
		attackerShortfall: attackers.shortfall,
		defenderShortfall: defenders.shortfall,
		attackerMultiplier,
		defenderMultiplier,
		...LAND_ENGAGEMENT,
		rng,
	})
	applyLosses({
		state,
		war,
		members: attackers.members,
		losses: result.attackerLosses,
	})
	applyLosses({
		state,
		war,
		members: defenders.members,
		losses: result.defenderLosses,
	})
	return {
		...result,
		attackerArmy,
		defenderArmy,
		attackerLossShare:
			attackerArmy > 0 ? result.attackerLosses / attackerArmy : 0,
		defenderLossShare:
			defenderArmy > 0 ? result.defenderLosses / defenderArmy : 0,
		...deploymentsOf({
			state,
			war,
			attackerSide,
			attackers,
			defenders,
			site,
			present: NOBODY,
		}),
	}
}

function wholeShips({ loss, rng }: WholeShipsParams): number {
	const whole = Math.floor(loss)
	return whole + (rng.random() < loss - whole ? 1 : 0)
}

function reachingShips(params: FleetParams): number {
	return PASSAGE.fleet(params).ships
}

function fightNaval({
	state,
	war,
	eventAttacker,
	waterBody,
	rng,
}: NavalFightParams): NavalBattleResult | null {
	const attackerSide = eventAttacker === war.attacker ? "attacker" : "defender"
	const defenderSide = attackerSide === "attacker" ? "defender" : "attacker"
	const attackers = PASSAGE.fleet({ state, war, side: attackerSide, waterBody })
	const defenders = PASSAGE.fleet({ state, war, side: defenderSide, waterBody })
	if (attackers.ships <= 0 || defenders.ships <= 0) {
		state.navalTotals.reachViolations++
		return null
	}
	const result = clash({
		attackers: attackers.members,
		defenders: defenders.members,
		attackerShortfall: 0,
		defenderShortfall: 0,
		attackerMultiplier: 1,
		defenderMultiplier: 1,
		...NAVAL_ENGAGEMENT,
		rng,
	})
	const members = [...attackers.members, ...defenders.members]
	const deployedShips = [...attackers.fleets, ...defenders.fleets]
	const leads = {
		attacker: eventAttacker,
		defender: eventAttacker === war.attacker ? war.defender : war.attacker,
	}
	const deployedRelations = [
		...attackers.members.map((member) => ({ member, lead: leads.attacker })),
		...defenders.members.map((member) => ({ member, lead: leads.defender })),
	].map(({ member, lead }) =>
		member.nation === lead
			? -1
			: RELATION_CODE[STATE.getRelation({ state, a: lead, b: member.nation })],
	)
	const lost = { attacker: 0, defender: 0 }
	let crewDeaths = 0
	for (const [side, coalition, losses] of [
		["attacker", attackers, result.attackerLosses],
		["defender", defenders, result.defenderLosses],
	] as const) {
		const strength = totalTroops(coalition.members)
		const requested = Math.min(
			coalition.ships,
			wholeShips({ loss: (losses / strength) * coalition.ships, rng }),
		)
		const shares = MATH.apportion({
			shares: coalition.fleets,
			total: requested,
		})
		for (const [i, member] of coalition.members.entries()) {
			const ships = Math.min(
				shares[i],
				COMMITMENT.ships({ state, nation: member.nation, war }),
			)
			if (ships <= 0) continue
			state.shipsCurrent[member.nation] = Math.max(
				0,
				state.shipsCurrent[member.nation] - ships,
			)
			state.navalTotals.shipsLost += ships
			lost[side] += ships
			const deaths =
				ships *
				CREW_DEATH_SHARE *
				NAVY.crew({
					techLevel: ECONOMY.realmTechLevel({ state, p: member.nation }),
				})
			crewDeaths += deaths
			state.navalTotals.crewDeaths += deaths
			killRural({ state, nation: member.nation, deaths })
		}
	}
	return {
		attackerWon: result.attackerWon,
		outcome: result.outcome,
		initialOutcome: result.initialOutcome,
		powerShare: result.powerShare,
		preBattleWinProbability: result.preBattleWinProbability,
		waterBody,
		attackerShips: attackers.ships,
		defenderShips: defenders.ships,
		attackerShipsLost: lost.attacker,
		defenderShipsLost: lost.defender,
		attackerCrew: totalTroops(attackers.members),
		defenderCrew: totalTroops(defenders.members),
		attackerLossShare: lost.attacker / attackers.ships,
		defenderLossShare: lost.defender / defenders.ships,
		crewDeaths,
		deployedNations: members.map((member) => member.nation),
		deployedShips,
		deployedRelations,
		deployedRoles: memberRoles({
			war,
			coalitions: [
				{ members: attackers.members, shortfall: 0 },
				{ members: defenders.members, shortfall: 0 },
			],
		}),
	}
}

// Troops aboard share the fate of the crews that carry them.
function drown({ state, war, side, site, share }: DrownParams): number {
	const { members } = coalition({ state, war, side, excluded: {}, site })
	const drowned = Object.values(
		applyTroopLosses({
			state,
			war,
			losses: casualties({
				members,
				losses: totalTroops(members) * share * CREW_DEATH_SHARE,
			}),
		}),
	).reduce((sum, men) => sum + men, 0)
	state.navalTotals.drowned += drowned
	return drowned
}

function plunder({
	state,
	raider,
	loser,
	province,
	sack,
}: PlunderParams): number {
	const outputLoot =
		FIELDS.prov.plunderedUntil.get({ state, p: province }) > state.time
			? 0
			: PLUNDER_OUTPUT_SHARE * ECONOMY.provinceOutput({ state, p: province })
	FIELDS.prov.plunderedUntil.set({
		state,
		p: province,
		value: state.time + STATE.deltaYear(PLUNDER_COOLDOWN_YEARS),
	})
	const loserTreasury = FIELDS.prov.treasury.get({ state, p: loser })
	const treasuryLoot = sack
		? PLUNDER_TREASURY_SHARE * Math.max(0, loserTreasury)
		: 0
	FIELDS.prov.treasury.set({
		state,
		p: loser,
		value: loserTreasury - treasuryLoot,
	})
	const loserBudget = TREASURY_BUDGET.get({ state, p: loser })
	loserBudget.plunder -= treasuryLoot
	loserBudget.otherChangesTotal -= treasuryLoot
	const crownLoot = (outputLoot + treasuryLoot) * (1 / 3)
	FIELDS.prov.treasury.set({
		state,
		p: raider,
		value: FIELDS.prov.treasury.get({ state, p: raider }) + crownLoot,
	})
	const raiderBudget = TREASURY_BUDGET.get({ state, p: raider })
	raiderBudget.plunder += crownLoot
	raiderBudget.otherChangesTotal += crownLoot
	return crownLoot
}

function raidOdds({ state, raider, victim, lift }: RaidOddsParams): RaidOdds {
	const raiding = fielded({
		state,
		nation: raider,
		soldiers: Math.min(
			lift,
			armySize({ state, nation: raider }) * RAID_PARTY_SHARE,
		),
	})
	const preview = previewMember({ state, nation: victim })
	const responding = {
		nation: victim,
		soldiers: preview.soldiers * RESPONSE_SHARE,
		force: preview.force * RESPONSE_SHARE,
	}
	const attack = Math.max(MIN_FORCE, raiding.force)
	const defense = Math.max(MIN_FORCE, responding.force * DEFENDER_BONUS)
	return {
		raiding,
		responding,
		attack,
		defense,
		threat: forceShare({ a: attack, b: defense, k: RAID_EXPONENT }),
	}
}

function raid({
	state,
	raider,
	victim,
	province,
	lift,
	rng,
}: RaidParams): RaidResult {
	const {
		raiding,
		responding,
		attack,
		defense,
		threat: danger,
	} = raidOdds({
		state,
		raider,
		victim,
		lift,
	})
	const raiderParty = raiding.soldiers
	const response = responding.soldiers
	const success = rng.random() < 1 - danger
	const ratio = success ? attack / defense : defense / attack
	const loserShare = lossShare({ ratio, multiplier: 1, rng })
	const winnerShare = lossShare({ ratio: 1 / ratio, multiplier: 1, rng })
	const raiderLosses = raiderParty * (success ? winnerShare : loserShare)
	const victimLosses = response * (success ? loserShare : winnerShare)
	applyLosses({
		state,
		members: [raiding],
		losses: raiderLosses,
		war: null,
	})
	applyLosses({
		state,
		members: [responding],
		losses: victimLosses,
		war: null,
	})
	return {
		success,
		loot: success
			? plunder({ state, raider, loser: victim, province, sack: false })
			: 0,
		raiderParty,
		response,
		raiderLosses,
		victimLosses,
	}
}

function exhausted(params: NationParams): boolean {
	return COALITION.exhausted(params)
}

function initialize({ state }: RecordArmiesParams): void {
	RECRUITMENT.initialize({ state })
	state.militaryReady = true
}

function validate({ state }: RecordArmiesParams): void {
	for (let nation = 0; nation < state.P; nation++) {
		const army = state.armyCurrent[nation]
		const ships = state.shipsCurrent[nation]
		if (
			!Number.isFinite(army) ||
			army < 0 ||
			!Number.isFinite(ships) ||
			ships < 0
		)
			throw new Error(
				`Invalid military holdings in realm ${nation}: ${army} soldiers, ${ships} ships`,
			)
	}
}

export const MILITARY = {
	totalTroops,
	totalForce,
	coalition,
	clash,
	landEngagement: LAND_ENGAGEMENT,
	casualties,
	applyTroopLosses,
	applyLosses,
	deploymentData,
	initialize,
	validate,
	armySize,
	atWar,
	upkeep,
	plunder,
	raid,
	raidOdds,
	threat,
	rebellionThreat,
	rebellionPreview,
	mobilize,
	recordArmies,
	fight,
	reachingShips,
	fightNaval,
	drown,
	exhausted,
	reach: PASSAGE.reach,
}
