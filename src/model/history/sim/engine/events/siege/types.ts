import type { WarSide } from "@/model/history/sim/engine/military/coalition/types"
import type { BattleOutcome } from "@/model/history/sim/engine/military/types"
import type { HistoryState, War } from "@/model/history/sim/engine/state/types"
import type { SharedRng } from "@/model/shared/random/rng"

export type Shortage = "supplies" | "food" | "water"
export type SiegeOutcome =
	| "surrendered"
	| "starved out"
	| "betrayed"
	| "stormed"
	| "relieved"
	| "lifted"
export type SiegeLiftReason =
	| "repelled"
	| "besiegers spent"
	| "invalid"
	| "war ended"
export interface Siege {
	province: number
	startTime: number
	phase: number
	besieger: number
	besiegerSide: WarSide
	startBesiegerStrength: number
	// Soldiers each defending member holds inside the walls.
	garrison: Record<number, number>
	// Armed townsfolk of the defending realm, outside any commitment.
	militia: number
	startGarrison: number
	shortages: Shortage[]
	breaches: number
	seaSupplied: boolean
	// Provinces the besiegers sailed from and landed at; -1 when they walked.
	embark: number
	landing: number
}
export type SiegeBeatData =
	| {
			beat:
				| "disease"
				| "supplies shortage"
				| "food shortage"
				| "water shortage"
				| "desertion"
				| "gates opened"
				| "surrender"
	  }
	| { beat: "breach"; breaches: number }
	| {
			beat: "sortie"
			won: boolean
			outcome: BattleOutcome
			powerShare: number
			effect: "breach repaired" | "works burned" | "none"
	  }
	| {
			beat: "assault"
			won: boolean
			outcome: BattleOutcome
			powerShare: number
			effect: "stormed" | "repelled" | "none"
	  }
	| {
			beat: "blockade imposed" | "blockade broken"
			won: boolean
			outcome: BattleOutcome
			powerShare: number
			effect: "blockaded" | "supplied" | "none"
			besiegerShips: number
			defenderShips: number
			besiegerShipsLost: number
			defenderShipsLost: number
	  }
	| {
			beat: "relief"
			won: boolean
			outcome: BattleOutcome
			powerShare: number
			effect: "relieved" | "none"
	  }
export interface SiegeParams {
	state: HistoryState
	war: War
	siege: Siege
}

export interface TickParams {
	state: HistoryState
	warIdx: number
	rng: SharedRng
}
export interface EndParams {
	state: HistoryState
	war: War
	outcome: SiegeOutcome
	reason: SiegeLiftReason | null
}
export interface FinishParams extends SiegeParams {
	outcome: SiegeOutcome
	reason: SiegeLiftReason | null
	rng: SharedRng
}

export interface LogBeatParams extends SiegeParams {
	beat: SiegeBeatData
	besiegerLosses: number
	garrisonLosses: number
}

export interface SiegeFleets {
	waterBody: number
	besiegers: number
	defenders: number
}
