import type { GameState } from "@/model/starreach/state/types"

export type Keyframe = {
	day: number
	buffer: ArrayBuffer
}

export type KeyframeStore = {
	frames: Keyframe[]
}

export type RecordFrameParams = {
	store: KeyframeStore
	state: GameState
}

export type FrameQuery = {
	store: KeyframeStore
	day: number
}
