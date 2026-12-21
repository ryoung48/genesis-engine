import type { SharedRng } from "@/model/shared/random/rng"
import type { GameState } from "@/model/starreach/state/types"
import type { ShroudEventRow, ShroudOp, Weight } from "@/model/starreach/tables/types"

export type EmpireRef = {
	state: GameState
	empire: number
}

export type RunParams = EmpireRef & {
	ops: readonly ShroudOp[]
	rng: SharedRng
}

export type OpParams = EmpireRef & {
	op: ShroudOp
	rng: SharedRng
}

export type EventParams = EmpireRef & {
	row: ShroudEventRow
	rng: SharedRng
}

export type BranchParams = EmpireRef & {
	branches: { weight: Weight; ops: ShroudOp[] }[]
	rng: SharedRng
}

export type BodyRef = {
	state: GameState
	body: number
}

export type BodyOpParams = BodyRef & {
	empire: number
	op: ShroudOp
	rng: SharedRng
}

export type EligibleParams = EmpireRef & {
	pool?: { event: string; weight: number }[] // [JUSTIFICATION] the failed-delve pool is the default; the on_shroud_delve pool is passed for its own roll
}

export type PickParams = EligibleParams & {
	rng: SharedRng
}
