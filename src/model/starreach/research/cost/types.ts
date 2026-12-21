import type { GameState } from "@/model/starreach/state/types"

export type SizeParams = {
	state: GameState
	empire: number
}

export type CostParams = {
	state: GameState
	empire: number
	id: string
}

export type FactorParams = {
	size: number
	techCost: number
}

export type SizeParts = {
	systems: number
	colonies: number
	districts: number
	popsRaw: number
	popsMult: number
	mult: number
}
