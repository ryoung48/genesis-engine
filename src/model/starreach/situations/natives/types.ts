import type { JobId } from "@/model/starreach/modifiers/types"
import type { Situation } from "@/model/starreach/situations/types"
import type { GameState } from "@/model/starreach/state/types"

export type NativeQuery = {
	state: GameState
	situation: Situation
}

export type HiredQuery = NativeQuery & {
	patron: boolean
}

export type FilledJobsQuery = NativeQuery & {
	job: JobId
}
