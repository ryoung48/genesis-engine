import type { MapSnapshot } from "@/model/starreach/worker-protocol/types"
import type { BattleLedger } from "@/ui/starreach/map/battles/types"
import type { LabelBox } from "@/ui/starreach/map/labels/types"
import type { Highlights } from "@/ui/starreach/map/types"

export type Camera = {
	hovered: number
	pointer: { x: number; y: number } | null
	highlights: Highlights
	left: number
	right: number
	top: number
	bottom: number
	zoom: number
}

export type EmpireAnchor = {
	empire: number
	system: number
	size: number
}

export type OverlayInput = {
	systemOwner: Int32Array
	surveyed: Uint8Array
	badges: Float32Array
}

export type SystemLabelCache = {
	key: string
	boxes: LabelBox[]
	rows: Map<
		number,
		ReturnType<typeof import("../../icons/paths").ICONS.yieldRow>[]
	>
}

export type OverlayState = {
	map: MapSnapshot
	input: OverlayInput
	anchors: EmpireAnchor[]
	maxSize: number
	empireCss: string[]
	capitals: Set<number>
	widths: Map<string, number>
	cache: SystemLabelCache | null
	tracks: Float32Array | null
	tracksAt: number
	daysPerSecond: number
	day: number
	ledger: BattleLedger
	viewVersion: number
}

export type InitParams = {
	map: MapSnapshot
	input: OverlayInput
}

export type DrawParams = {
	ctx: CanvasRenderingContext2D
	state: OverlayState
	camera: Camera
	width: number
	height: number
	dpr: number
	nowMs: number
}

export type ViewParams = {
	state: OverlayState
	input: OverlayInput
}

export type DeltaParams = {
	state: OverlayState
	day: number
	battles: Int32Array
	tracks: Float32Array | null
	nowMs: number
}

export type PaceParams = {
	state: OverlayState
	daysPerSecond: number
	nowMs: number
}

export type Projection = {
	x: (world: number) => number
	y: (world: number) => number
}

export type TextParams = {
	ctx: CanvasRenderingContext2D
	text: string
	x: number
	y: number
	px: number
	color: string
	bold: boolean
}

export type IconParams = {
	ctx: CanvasRenderingContext2D
	icon: string
	x: number
	y: number
	px: number
	color: string
}

export type WidthParams = {
	ctx: CanvasRenderingContext2D
	state: OverlayState
	text: string
	px: number
}

export type SystemLabelParams = {
	ctx: CanvasRenderingContext2D
	state: OverlayState
	camera: Camera
	project: Projection
	width: number
	height: number
}

export type EmpireLabelParams = SystemLabelParams

export type PlacedFleet = {
	members: import("@/ui/starreach/map/motion/types").Placement[]
	power: number
	item: import("@/ui/starreach/map/motion/types").Placement
	x: number
	y: number
	size: number
	role: import("@/model/starreach/fleets/types").FleetRole
	fill: string
}

export type PaceSource = {
	speedIndex: number
	paused: boolean
}

export type FleetLayerParams = {
	civilian: boolean
	state: OverlayState
	project: Projection
	width: number
	height: number
	nowMs: number
}

export type RingLayerParams = {
	ctx: CanvasRenderingContext2D
	state: OverlayState
	project: Projection
	nowMs: number
}

export type BadgeLayerParams = {
	fleetEdges: Map<number, number>
	camera: Camera
	ctx: CanvasRenderingContext2D
	state: OverlayState
	project: Projection
	width: number
	height: number
}
