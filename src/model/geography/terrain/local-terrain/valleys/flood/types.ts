import type {
	GridJitter,
	GridMetric,
	GridSpec,
} from "@/model/geography/terrain/local-terrain/lattice/types"

export interface FloodParams {
	heights: Float32Array
	// 1 where water leaves the window: sea, lake, river or rim
	outlet: Uint8Array
	grid: GridSpec
	// From FLOOD.stepLengths
	lengths: Float32Array
	jitter: GridJitter
}

export interface StepLengthsParams {
	grid: GridSpec
	metric: GridMetric
	jitter: GridJitter
}

export interface Drainage {
	// Every point after the one it drains to
	order: Int32Array
	// Where each point drains to; itself at an outlet
	receiver: Int32Array
	// Length in km of the step to the receiver
	reach: Float32Array
	reached: number
}

export interface RimPoint {
	at: number
	inner: number
}
