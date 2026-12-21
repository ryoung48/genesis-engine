import type { GameState } from "@/model/starreach/state/types"
import type { ResolutionEffect, ResolutionRow } from "@/model/starreach/tables/types"

export type RunAllRef = {
	state: GameState
	effects: ResolutionEffect[]
	target: number
}

export type EnactRef = {
	state: GameState
	row: ResolutionRow
	target: number
}
