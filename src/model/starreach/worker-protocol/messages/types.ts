import type { ExplainRequest } from "@/model/starreach/explain/types"
import type { PanelRequest } from "@/model/starreach/panels/types"
import type { HistoryMeasure } from "@/model/starreach/history/types"
import type { GameState } from "@/model/starreach/state/types"
import type { MapMode } from "@/model/starreach/views/types"
import type { SpeedIndex, ViewTarget } from "@/model/starreach/worker-protocol/types"

export type SnapshotParams = {
	state: GameState
	view: ViewTarget
	speedIndex: SpeedIndex
	paused: boolean
	mapMode: MapMode
	keyframeDays: number[]
}

export type DeltaParams = {
	state: GameState
	view: ViewTarget
	tracks: boolean
}

export type MonthlyParams = {
	state: GameState
	view: ViewTarget
}

export type SummaryParams = {
	state: GameState
	empire: number
}

export type StateOnly = {
	state: GameState
}

export type ExplainMessageParams = {
	state: GameState
	request: ExplainRequest
}

export type HistoryMessageParams = {
	state: GameState
	measure: HistoryMeasure | "score"
}

export type EventLogMessageParams = {
	// [JUSTIFICATION] Model callers without a viewing empire request the observer log.
	view?: ViewTarget
	state: GameState
	before: number
}

export type SystemMessageParams = {
	state: GameState
	view: ViewTarget
	system: number
}

export type WarMessageParams = {
	state: GameState
	id: number
}

export type PanelMessageParams = {
	state: GameState
	request: PanelRequest
}
