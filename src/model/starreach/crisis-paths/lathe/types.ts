import type { PathRecord } from "@/model/starreach/crisis-paths/types"
import type { GameState } from "@/model/starreach/state/types"

export type RecordRef = {
	state: GameState
	record: PathRecord
}

export type RecordOnly = {
	record: PathRecord
}

export type ModuleRef = RecordOnly & {
	id: string
}

export type ProjectRef = RecordRef & {
	id: string
}

export type Project = {
	id: string
	days: number
	cost: Record<string, number>
	tech: string
}

export type CostRef = {
	state: GameState
	empire: number
	cost: Record<string, number>
}

export type Output = {
	physics: number
	society: number
	engineering: number
	advancedLogic: number
}
