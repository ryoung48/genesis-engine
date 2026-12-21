import type { Focus } from "@/ui/starreach/map/types"
import type { GalaxyShapeId } from "@/model/starreach/generation/placement/types"
import type { ExplainAnswer, ExplainRequest } from "@/model/starreach/explain/types"
import type { PanelId } from "@/model/starreach/panels/types"
import type { Outliner, OutlinerRow } from "@/model/starreach/outliner/types"
import type {
	EmpireSummary,
	JumpProgress,
	MapSnapshot,
	SpeedIndex,
	StarreachRequest,
	StarreachResponse,
	StarreachSnapshot,
	StarreachDelta,
} from "@/model/starreach/worker-protocol/types"

export type SimPhase = "idle" | "starting" | "running"

export type StartParams = {
	seed: string
	shape: GalaxyShapeId
}

export type ReplyType = "history" | "explain" | "event-log" | "wars" | "war" | "score" | "system" | "monthly-series" | "panel"

// [JUSTIFICATION] optional: a reply exists only after the panel that asked for it has sent its request.
export type Replies = { [K in ReplyType]?: Extract<StarreachResponse, { type: K }> }

export type DeltaListener = (delta: StarreachDelta) => void

export type DeltaSubscribe = (listener: DeltaListener) => () => void

export type StarreachSim = {
	phase: SimPhase
	map: MapSnapshot | null
	snapshot: StarreachSnapshot | null
	outliner: Outliner | null
	summary: EmpireSummary | null
	jump: JumpProgress | null
	replies: Replies
	error: string | null
	start: (params: StartParams) => void
	setSpeed: (speedIndex: SpeedIndex) => void
	setPaused: (paused: boolean) => void
	send: (request: StarreachRequest) => void
	subscribe: DeltaSubscribe
}

export type DockId = Exclude<PanelId, "colony"> | "wars" | "score" | "events" | "history" | "system"

export type Selection = {
	dock: DockId
	subject: number
}

export type SelectionTarget = Selection & {
	system: number
	colony: number
}

export type SelectParams = {
	row: OutlinerRow
}

export type ObserverState = {
	dock: DockId | null
	subject: number
	empire: number
	system: number
	selectedRow: string
	colony: number
	focus: Focus | null
}

export type Observer = ObserverState & {
	viewer: number | null
	openDock: (dock: DockId) => void
	closeDock: () => void
	selectEmpire: (empire: number) => void
	selectRow: (params: SelectParams) => void
	selectSystem: (system: number) => void
	goHome: () => void
	back: () => void
	selectWar: (war: number) => void
	setFog: (fogged: boolean) => void
	fogged: boolean
}

export type ExplainSource = {
	answer: ExplainAnswer | null
	ask: (request: ExplainRequest) => void
}

export type CoreParams = {
	ctx: CanvasRenderingContext2D
	scale: number
}
