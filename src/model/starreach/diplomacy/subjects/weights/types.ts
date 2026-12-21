import type { GameState } from "@/model/starreach/state/types"
import type { SubjectWeight } from "@/model/starreach/tables/types"

export type WeightRef = {
	state: GameState
	holder: number
	overlord: number
	candidate: number
	weight: SubjectWeight
}

export type PresetWeightRef = {
	state: GameState
	overlord: number
	subject: number
	preset: string
}
