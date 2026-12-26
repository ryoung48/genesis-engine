import type { Walker } from "@/model/geography/lid/walks/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface Track {
	points: Walker[]
	lengthKm: number
}

export interface TraceTrackParams {
	start: Walker
	lengthKm: number
	bendAt: (km: number) => number
}

export interface FrameTrackParams {
	mesh: SphereMesh
	track: Track
	reachKm: number
}

export interface TrackFrame {
	alongKm: Float32Array
	acrossKm: Float32Array
}

export interface TurnedParams {
	walker: Walker
	angle: number
}

export interface TrackAtParams {
	track: Track
	km: number
}

export interface GrainParams {
	alongKm: number
	acrossKm: number
	longKm: number
	wideKm: number
	lane: number
}

export type Grain = (params: GrainParams) => number
