import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type { LocalScenery } from "@/ui/genesis/local-terrain/client/types"
import type { GroundCover } from "@/ui/genesis/local-terrain/cover/types"
import type { SceneFrame } from "@/ui/genesis/local-terrain/scene/frame/types"
import type { HoldParams } from "@/ui/genesis/local-terrain/scene/walk/types"

export interface LocalSceneParams {
	canvas: HTMLCanvasElement
	// Fewer points and pixels, for phones and tablets
	light: boolean
}

export interface ShowParams {
	world: SerializedGenesisWorld
	scenery: LocalScenery
}

// From above, or from the eyes of someone standing on the ground
export type Lookout = "above" | "ground"

export interface LocalScene {
	look: (from: Lookout) => void
	hold: (params: HoldParams) => void
	show: (params: ShowParams) => void
	resize: () => void
	dispose: () => void
}

export interface RiverPiecesParams {
	scenery: LocalScenery
	frame: SceneFrame
	cover: GroundCover
}

export interface DataTextureParams {
	data: Float32Array
	side: number
	// Numbers held at each point
	numbers: 1 | 4
}

export interface StandParams {
	shown: SceneFrame
	seconds: number
}
