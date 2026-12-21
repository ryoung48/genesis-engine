import type { ExplainAnswer, ExplainRequest } from "@/model/starreach/explain/types"
import type { SystemView } from "@/model/starreach/fog/types"
import type { HistoryMeasure, Series } from "@/model/starreach/history/types"
import type { DiscoveryPage } from "@/model/starreach/history/log/types"
import type { MonthlySeries } from "@/model/starreach/history/monthly/types"
import type { PanelRequest, PanelView } from "@/model/starreach/panels/types"
import type { Outliner } from "@/model/starreach/outliner/types"
import type { ResourceStock } from "@/model/starreach/economy/types"
import type { ScoreRow, ScoreWinner } from "@/model/starreach/score/types"
import type { WarDetail, WarList } from "@/model/starreach/war/summary/types"
import type { Nebula } from "@/model/starreach/generation/systems/types"
import type { GalaxyShapeId } from "@/model/starreach/generation/placement/types"
import type { CalendarDate } from "@/model/starreach/tick/types"
import type { MapMode, MapView } from "@/model/starreach/views/types"

export type ViewTarget = { kind: "all" } | { kind: "empire"; empire: number }

export type SpeedIndex = 0 | 1 | 2 | 3 | 4

export type StarreachRequest =
	| { type: "start"; seed: string; shape: GalaxyShapeId }
	| { type: "set-speed"; speedIndex: SpeedIndex; paused: boolean }
	| { type: "set-view"; view: ViewTarget }
	| { type: "set-map-mode"; mode: MapMode }
	| { type: "jump-to"; day: number }
	| { type: "history-request"; measure: HistoryMeasure | "score" }
	| { type: "explain"; request: ExplainRequest }
	| { type: "event-log-request"; before: number }
	| { type: "wars-request" }
	| { type: "war-request"; war: number }
	| { type: "score-request" }
	| { type: "system-request"; system: number }
	| { type: "set-chart-open"; open: boolean }
	| { type: "monthly-request" }
	| { type: "panel-request"; request: PanelRequest }

export type MapSnapshot = {
	shape: string
	systemCount: number
	radius: number
	positions: Float32Array
	laneCount: number
	lanes: Int32Array
	laneAdjOffset: Int32Array
	laneAdjList: Int32Array
	homes: Int32Array
	empireNames: string[]
	empireColors: Float32Array
	empireListed: boolean[]
	empireFleetNames: (string | null)[]
	starClass: string[]
	systemNames: string[]
	nebulas: Nebula[]
}

export type EmpireIdentity = {
	names: string[]
	colors: Float32Array
	homes: Int32Array
	listed: boolean[]
	fleetNames: (string | null)[]
}

export type StarreachSnapshot = {
	seed: string
	day: number
	date: CalendarDate
	speedIndex: SpeedIndex
	paused: boolean
	view: ViewTarget
	mapView: MapView
	badges: Float32Array
	systemOwner: Int32Array
	surveyed: Uint8Array
	keyframeDays: number[]
	identity: EmpireIdentity
}

export type EmpireSummary = {
	empire: number
	day: number
	resources: ResourceStock
	net: ResourceStock
	tradeProduced: number
}

export type ScoreSnapshot = {
	victoryYears: number
	winner: ScoreWinner | null
	latest: ScoreRow[]
}

export type JumpProgress = {
	day: number
	target: number
}

export type StarreachDelta = {
	day: number
	date: CalendarDate
	battles: Int32Array
	// [JUSTIFICATION] only the last day of a worker batch carries fleet tracks; the others would be replaced before they could be drawn.
	tracks?: Float32Array
}

export type StarreachResponse =
	| { type: "map"; map: MapSnapshot }
	| { type: "snapshot"; snapshot: StarreachSnapshot }
	| { type: "delta"; delta: StarreachDelta }
	| { type: "history"; series: Series }
	| { type: "explain"; answer: ExplainAnswer }
	| { type: "outliner"; outliner: Outliner }
	| { type: "empire-summary"; summary: EmpireSummary }
	| { type: "event-log"; page: DiscoveryPage }
	| { type: "wars"; list: WarList }
	| { type: "war"; war: number; detail: WarDetail | null }
	| { type: "score"; score: ScoreSnapshot }
	| { type: "system"; view: SystemView }
	| { type: "monthly-series"; series: MonthlySeries }
	| { type: "panel"; view: PanelView }
	| { type: "jump"; progress: JumpProgress }
	| { type: "error"; message: string }
