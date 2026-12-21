import type { Point } from "@/model/starreach/fleets/travel/types"
import type { GameState } from "@/model/starreach/state/types"

export type KnowledgeState = {
	surveyed: Uint8Array
	partial: Record<string, number[]>
}

export type KnowledgeParams = {
	state: GameState
}

export type GrowKnowledgeParams = {
	state: GameState
	from: number
}

export type SystemKnowledgeParams = {
	state: GameState
	empire: number
	system: number
}

export type EmpireKnowledgeParams = {
	state: GameState
	empire: number
}

export type NextTargetParams = {
	state: GameState
	empire: number
	from: number
	exclude: readonly number[]
	closed: ReadonlySet<number>
}

export type SurveyTarget = {
	system: number
	path: number[]
}

export type SurveyCompletion = {
	empire: number
	system: number
}

export type VisibleBody = {
	body: number
	classId: string
	deposits: string[]
	habitability: number
}

export type NearestParams = SystemKnowledgeParams & {
	from: Point
}
