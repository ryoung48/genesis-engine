import type { GameState } from "@/model/starreach/state/types"

export type BodyFeaturesParams = {
	state: GameState
	body: number
}

export type Surface = {
	features:string[]
	blockers:string[]
	deposits:string[]
}
