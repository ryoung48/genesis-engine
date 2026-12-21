import type { GameState } from "@/model/starreach/state/types"

export type SpecialistRef = {
	specialist: string
}

export type SpeedRef = {
	state: GameState
	subject: number
	specialist: string
}
