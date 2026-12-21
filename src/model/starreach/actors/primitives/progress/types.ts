import type { Primitive } from "@/model/starreach/actors/types"
import type { GameState } from "@/model/starreach/state/types"

export type ProgressParams = {
	state: GameState
	native: Primitive
}

export type FtlOutcome = "empire" | "integrated"

export type FtlResult = {
	outcome: FtlOutcome
	empire: number
}
