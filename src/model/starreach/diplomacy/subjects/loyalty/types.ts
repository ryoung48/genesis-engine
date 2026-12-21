import type { GameState } from "@/model/starreach/state/types"

export type BandRef = {
	state: GameState
	overlord: number
	subject: number
}

export type OpinionBandRef = {
	opinion: number
}

export type RatioBandRef = {
	ratio: number
}
