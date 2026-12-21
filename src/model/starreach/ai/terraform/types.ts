import type { GameState } from "@/model/starreach/state/types"
import type { TerraformLink } from "@/model/starreach/tables/types"

export type ConvertParams = {
	state: GameState
	special: boolean
}

export type ClassHabitabilityParams = {
	state: GameState
	empire: number
	classId: string
}

export type OwnedBodiesParams = {
	state: GameState
}

export type BestParams = {
	state: GameState
	empire: number
	bodies: number[]
	special: boolean
}

export type ShouldParams = {
	state: GameState
	empire: number
	link: TerraformLink
}

export type Choice = {
	body: number
	toClass: string
	score: number
	size: number
}
