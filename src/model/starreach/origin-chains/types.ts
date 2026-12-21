import type { SharedRng } from "@/model/shared/random/rng"
import type { Candidate } from "@/model/starreach/leaders/types"
import type { GameState } from "@/model/starreach/state/types"
import type { ChainEvent, ChainOp } from "@/model/starreach/tables/types"

export type ChainTimer = { empire: number; event: string; day: number }

export type FlagExpiry = { empire: number; flag: string; day: number }

export type ChainHolding = {
	empire: number
	origin: string
	system: number
	offered: Candidate | null
	offerLevel: number
	hired: number
	crash: number
	havenPops: number
	nextPulse: number
	started: boolean
}

export type RingColony = { empire: number; body: number; day: number }

export type OriginChainState = {
	timers: ChainTimer[]
	expiries: FlagExpiry[]
	holdings: ChainHolding[]
	ringColonies: RingColony[]
	fired: Record<string, number>
}

export type StateRef = { state: GameState }

export type EmpireRef = StateRef & { empire: number }

export type FireParams = EmpireRef & { event: string }

export type FireFn = (params: FireParams) => void

export type RunParams = EmpireRef & { ops: readonly ChainOp[]; rng: SharedRng; fire: FireFn }

export type OpParams = EmpireRef & { op: ChainOp; rng: SharedRng; fire: FireFn }

export type ScheduleParams = EmpireRef & { event: string; days: number }

export type FlagParams = EmpireRef & { flag: string }

export type TimedFlagParams = FlagParams & { days: number }

export type EventParams = EmpireRef & { row: ChainEvent }

export type ResourceParams = EmpireRef & { resource: string; amount: number }

export type BodyFlagParams = StateRef & { system: number; flag: string }

export type SystemBodyParams = StateRef & { system: number }

export type CountParams = StateRef & { system: number; count: number }
