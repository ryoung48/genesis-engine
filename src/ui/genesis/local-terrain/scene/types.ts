import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type { LocalScenery } from "@/ui/genesis/local-terrain/client/types"
import type { SceneFrame } from "@/ui/genesis/local-terrain/scene/frame/types"

export interface LocalSceneParams {
	canvas: HTMLCanvasElement
	// Fewer points and pixels, for phones and tablets
	light: boolean
}

export interface ShowParams {
	world: SerializedGenesisWorld
	scenery: LocalScenery
}

export interface LocalScene {
	show: (params: ShowParams) => void
	resize: () => void
	dispose: () => void
}

export interface RiverPiecesParams {
	scenery: LocalScenery
	frame: SceneFrame
}

export interface DataTextureParams {
	data: Float32Array
	side: number
	// Numbers held at each point
	numbers: 1 | 2 | 4
}
