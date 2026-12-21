import { PROGRESSION } from "@/model/starreach/leaders/progression"
import type { FrameQuery, Keyframe, KeyframeStore, RecordFrameParams } from "@/model/starreach/history/keyframes/types"
import { STATE } from "@/model/starreach/state"

const KEYFRAME_YEARS = 20
const KEYFRAME_MAX = 16
const KEYFRAME_DAYS = KEYFRAME_YEARS * PROGRESSION.DAYS_PER_YEAR

function empty(): KeyframeStore {
	return { frames: [] }
}

function record({ store, state }: RecordFrameParams): void {
	if (state.day % KEYFRAME_DAYS !== 0 || store.frames.some((frame) => frame.day === state.day)) return
	if (store.frames.length >= KEYFRAME_MAX) store.frames = store.frames.filter((_, index) => index % 2 === 0)
	store.frames.push({ day: state.day, buffer: STATE.serialize(state) })
}

function nearest({ store, day }: FrameQuery): Keyframe | undefined {
	let found: Keyframe | undefined
	for (const frame of store.frames) if (frame.day <= day && (found === undefined || frame.day > found.day)) found = frame
	return found
}

function dropAfter({ store, day }: FrameQuery): void {
	store.frames = store.frames.filter((frame) => frame.day <= day)
}

function bytes({ frames }: KeyframeStore): number {
	return frames.reduce((sum, frame) => sum + frame.buffer.byteLength, 0)
}

export const KEYFRAMES = { KEYFRAME_YEARS, KEYFRAME_MAX, empty, record, nearest, dropAfter, bytes }
