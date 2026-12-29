import type { GridSpec } from "@/model/geography/terrain/local-terrain/lattice/types"
import type {
	AreaPlan,
	AreaRequest,
	LocalArea,
	LocalSurroundings,
	LocalSurvey,
	TerrainWindow,
	WindowId,
} from "@/model/geography/terrain/local-terrain/types"
import type { DrawnRiversWorld } from "@/ui/genesis/local-terrain/drawn-rivers/types"

export type TerrainJob =
	// Reads the whole world once; the worker opens the survey for itself and hands it back for the others
	| { kind: "survey"; world: DrawnRiversWorld }
	| { kind: "open"; survey: LocalSurvey }
	| { kind: "plan"; request: AreaRequest }
	| { kind: "carve"; window: WindowId }
	// Windows another worker carved, so this one need not
	| { kind: "keep"; windows: TerrainWindow[] }
	| { kind: "area"; grid: GridSpec }

export type TerrainJobKind = TerrainJob["kind"]

export interface TerrainResults {
	survey: LocalSurvey
	open: null
	plan: { grid: GridSpec; windows: AreaPlan }
	carve: TerrainWindow
	keep: null
	area: LocalScenery
}

export interface LocalScenery {
	area: LocalArea
	surroundings: LocalSurroundings
}

export interface TerrainRequest {
	id: number
	job: TerrainJob
}

export type TerrainResponse =
	| { id: number; result: TerrainResults[TerrainJobKind] }
	| { id: number; message: string }

export interface TerrainWaiting {
	resolve: (result: TerrainResults[TerrainJobKind]) => void
	reject: (error: Error) => void
}

export interface TerrainHand {
	run: <Kind extends TerrainJobKind>(
		job: Extract<TerrainJob, { kind: Kind }>,
	) => Promise<TerrainResults[Kind]>
	dispose: () => void
}

export interface MakeParams {
	request: AreaRequest
	// Between 0 and 1
	onProgress: (done: number) => void
}

export interface TerrainClient {
	make: (params: MakeParams) => Promise<LocalScenery>
	dispose: () => void
}
