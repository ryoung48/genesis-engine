import type { SharedRng } from "@/model/shared/random/rng"
import type { GameState } from "@/model/starreach/state/types"
import type { Predicate, StoryOp } from "@/model/starreach/tables/types"

export type StoryWhere = {
 // [JUSTIFICATION] Only staffed jobs have an assigned scientist.
 scientist?:number
	system: number
	body: number
}

export type StoryResult = {
	kind: StoryOp["op"]
	detail: string
	amount: number
}

export type ApplyOpsParams = {
	state: GameState
	empire: number
	ops: readonly StoryOp[]
	where: StoryWhere
	rng: SharedRng
}

export type ApplyOpParams = Omit<ApplyOpsParams, "ops"> & {
	op: StoryOp
}

export type HoldsParams = Pick<ApplyOpsParams, "state" | "empire" | "where"> & { predicate: Predicate } // M45

export type PlaceParams = Pick<ApplyOpsParams, "state" | "where"> & { op: StoryOp } // M29b

export type TechParams = Omit<ApplyOpsParams, "ops"> & {
	tech: string
	area: string
	progress: number
}

export type LususParams = { state: GameState; empire: number; origin: number; op: Extract<StoryOp, { op: "lusus" | "lusus-hostility" }> } // M43d
