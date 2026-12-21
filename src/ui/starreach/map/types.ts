import type { MapView } from "@/model/starreach/views/types"
import type { MapSnapshot } from "@/model/starreach/worker-protocol/types"
import type { PaceSource } from "@/ui/starreach/map/overlay/types"

export type ViewInput = {
	mapView: MapView
	systemOwner: Int32Array
	surveyed: Uint8Array
	badges: Float32Array
}

export type DeltaInput = {
	day: number
	battles: Int32Array
	// [JUSTIFICATION] null on the intermediate days of a worker batch, which carry no fleet tracks.
	tracks: Float32Array | null
}

export type SceneParams = {
	canvas: HTMLCanvasElement
	overlay: HTMLCanvasElement
	map: MapSnapshot
	view: ViewInput
	onPick: (system: number) => void
}

export type Focus = {
	x: number
	y: number
	nonce: number
}

export type Highlights = { colonies: boolean; deposits: boolean }

export type CameraPose = { x: number; y: number; zoom: number }

export type SceneHandle = {
	pose: () => CameraPose
	setPose: (pose: CameraPose) => void
	setHighlights: (value: Highlights) => void
	resetCamera: () => void
	setView: (params: ViewInput) => void
	pushDelta: (params: DeltaInput) => void
	setPace: (params: PaceSource) => void
	centerOn: (focus: Focus) => void
	resize: () => void
	dispose: () => void
}

export type OwnerLayersParams = {
	map: MapSnapshot
	view: ViewInput
}

export type NebulaLayerParams = {
	map: MapSnapshot
}

export type StarLayerParams = {
	map: MapSnapshot
	surveyed: Uint8Array
}

export type LaneParams = {
	map: Pick<MapSnapshot, "lanes" | "laneCount">
	mask: Uint8Array
}
