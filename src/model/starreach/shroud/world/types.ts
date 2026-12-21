import type { SharedRng } from "@/model/shared/random/rng"
import type { GameState } from "@/model/starreach/state/types"
import type { ShroudOp } from "@/model/starreach/tables/types"

export type WorldOp = Extract<ShroudOp, { op: "spawn-world" | "create-arkship" }>

export type WorldParams = {
	state: GameState
	empire: number
	op: WorldOp
	rng: SharedRng
}
