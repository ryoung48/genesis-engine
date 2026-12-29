import type {
	GridSpec,
	LatticeSpec,
} from "@/model/geography/terrain/local-terrain/lattice/types"
import type {
	TerrainWindow,
	WindowId,
	WindowStage,
} from "@/model/geography/terrain/local-terrain/types"

export interface BlendParams {
	lattice: LatticeSpec
	stage: WindowStage
	// Half the width of the fade between windows, in lattice points
	fade: number
	grid: GridSpec
	window: (id: WindowId) => TerrainWindow
}

export type UnderParams = Omit<BlendParams, "window">

export interface TileShare {
	tile: number
	share: number
}

export interface SharesParams {
	// Along one side of a cube face, in lattice points
	position: number
	fade: number
}

export interface LineParams {
	start: number
	count: number
}
