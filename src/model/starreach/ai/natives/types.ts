import type { Primitive } from "@/model/starreach/actors/types"
import type { GameState } from "@/model/starreach/state/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type NativeParams = EmpireParams & {
	native: Primitive
}

export type RankParams = EmpireParams & {
	natives: Primitive[]
}
