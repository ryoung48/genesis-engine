import type { WarSide } from "@/model/history/sim/engine/military/coalition/types"
import type { RecruitmentTargets } from "@/model/history/sim/engine/military/recruitment/types"
import type { HistoryState, War } from "@/model/history/sim/engine/state/types"
import type { SharedRng } from "@/model/shared/random/rng"

export interface NationParams {
	state: HistoryState
	nation: number
}

export interface SideMembersParams extends NationParams {
	type: "offensive" | "defensive"
	target: number
}

export interface ForceShareParams {
	a: number
	b: number
	k: number
}

export interface ThreatForceParams {
	state: HistoryState
	members: CoalitionMember[]
}

export interface ThreatParams {
	state: HistoryState
	attacker: number
	defender: number
}

export interface CapTroopsParams {
	members: CoalitionMember[]
	limit: number
}

export interface DrownParams {
	state: HistoryState
	war: War
	side: WarSide
	site: number
	// Share of the side's ships that were lost.
	share: number
}

export interface RebellionThreatParams {
	state: HistoryState
	overlord: number
	subject: number
}

export interface LeagueStrength {
	army: number
	force: number
}

export interface RebellionPreview {
	crown: RecruitmentTargets
	rebel: RecruitmentTargets
	league: LeagueStrength
	existingWars: number
	crownShips: number
	rebelShips: number
	crownStrength: number
	rebelStrength: number
	threat: number
}

export interface CoalitionParams {
	state: HistoryState
	war: War
	side: WarSide
	// Soldiers of each member that are held out of the field.
	excluded: Record<number, number>
	// Province the troops are needed at; -1 to count them wherever they are.
	site: number
}

export interface CoalitionMember {
	nation: number
	soldiers: number
	force: number
}

export interface NavalCoalition {
	members: CoalitionMember[]
	// Ships each member commits, in member order.
	fleets: number[]
	ships: number
}

export interface Coalition {
	members: CoalitionMember[]
	// Missing share of the strength its members entered the war with.
	shortfall: number
}

export interface MemberDeploymentsParams {
	state: HistoryState
	war: War
	side: WarSide
	nations: number[]
	// Province the troops are needed at; -1 to count them wherever they are.
	site: number
	// Troops already at the site, which need no ships to be there.
	present: number
}

export interface FightParams {
	state: HistoryState
	war: War
	eventAttacker: number
	site: number
	attackerMultiplier: number
	defenderMultiplier: number
	rng: SharedRng
}

export type BattleOutcome =
	| "inconclusive"
	| "normal"
	| "decisive"
	| "rout"
	| "uncontested"
	| "empty"

export interface RecordArmiesParams {
	state: HistoryState
}

export interface LeadRelationsParams {
	state: HistoryState
	coalitions: Coalition[]
}

export interface MemberRolesParams {
	war: War
	coalitions: Coalition[]
}

export interface DeploymentsOfParams {
	state: HistoryState
	war: War
	attackerSide: WarSide
	attackers: Coalition
	defenders: Coalition
	site: number
	present: Record<WarSide, number>
}

export interface BattleDeployments {
	attackerDeployed: number
	defenderDeployed: number
	// Each coalition member's deployed troops after the battle.
	deployments: CoalitionMember[]
	// Each member's relation from its coalition's lead, -1 for the lead.
	relations: number[]
	roles: ("backer" | null)[]
}

export interface MobilizeParams {
	state: HistoryState
	war: War
}

export interface BattleResult extends BattleDeployments {
	outcome: BattleOutcome
	initialOutcome: BattleOutcome
	attackerWon: boolean
	preBattleWinProbability: number
	powerShare: number
	attackerArmy: number
	defenderArmy: number
	attackerLossShare: number
	defenderLossShare: number
	loserShortfall: number
}

export interface ApplyLossesParams {
	war: War | null
	state: HistoryState
	members: CoalitionMember[]
	losses: number
}

export interface LossShareParams {
	ratio: number
	multiplier: number
	rng: SharedRng
}

export interface PlunderParams {
	state: HistoryState
	raider: number
	loser: number
	province: number
	sack: boolean
}

export interface RaidOddsParams {
	state: HistoryState
	raider: number
	victim: number
	// The most raiders that can get there; infinite where they can walk.
	lift: number
}

export interface RaidOdds {
	raiding: CoalitionMember
	responding: CoalitionMember
	attack: number
	defense: number
	// Chance the raiders are driven off.
	threat: number
}

export interface RaidParams extends RaidOddsParams {
	province: number
	rng: SharedRng
}

export interface RaidResult {
	success: boolean
	loot: number
	raiderParty: number
	response: number
	raiderLosses: number
	victimLosses: number
}

export interface CasualtiesParams {
	members: CoalitionMember[]
	losses: number
}
export interface ApplyTroopLossesParams {
	state: HistoryState
	war: War | null
	losses: Record<number, number>
}
export interface DeploymentDataParams {
	state: HistoryState
	war: War
	attackerSide: WarSide
	site: number
	present: Record<WarSide, number>
}
export interface ClashParams {
	attackers: CoalitionMember[]
	defenders: CoalitionMember[]
	attackerShortfall: number
	defenderShortfall: number
	attackerMultiplier: number
	defenderMultiplier: number
	lossScale: number
	pursuit: { min: number; max: number }
	rng: SharedRng
}
export interface ClashResult {
	attackerWon: boolean
	outcome: BattleOutcome
	initialOutcome: BattleOutcome
	powerShare: number
	preBattleWinProbability: number
	attackerLosses: number
	defenderLosses: number
	loserShortfall: number
}

export interface AttendParams extends NationParams {
	members: CoalitionMember[]
}

export interface NavalFightParams {
	state: HistoryState
	war: War
	eventAttacker: number
	waterBody: number
	rng: SharedRng
}

export interface NavalBattleResult {
	attackerWon: boolean
	outcome: BattleOutcome
	initialOutcome: BattleOutcome
	powerShare: number
	preBattleWinProbability: number
	waterBody: number
	attackerShips: number
	defenderShips: number
	attackerShipsLost: number
	defenderShipsLost: number
	attackerCrew: number
	defenderCrew: number
	attackerLossShare: number
	defenderLossShare: number
	crewDeaths: number
	deployedNations: number[]
	deployedShips: number[]
	deployedRelations: number[]
	deployedRoles: ("backer" | null)[]
}

export interface RuralDeathsParams {
	state: HistoryState
	nation: number
	deaths: number
}

export interface WholeShipsParams {
	loss: number
	rng: SharedRng
}
