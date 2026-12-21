import type { GameState } from "@/model/starreach/state/types"

export type Point = {
	x: number
	y: number
}

export type Mover = {
	speed: number
	windup: number
	interstellar: number
	start: Point
}

export type LegTimes = {
	crossing: number
	total: number
	lane: number
}

export type SystemRef = {
	state: GameState
	system: number
}

export type EdgeParams = SystemRef & {
	toward: number
}

export type BodyRef = {
	state: GameState
	body: number
}

export type CrossParams = SystemRef & {
	mover: Mover
	from: Point
	to: Point
}

export type LegParams = SystemRef & {
	mover: Mover
	from: Point
	next: number
}

export type EntryParams = SystemRef & {
	previous: number
}

export type LaneParams = {
	state: GameState
	from: number
	to: number
}

export type LaneTimeParams = LaneParams & {
	mover: Mover
}

export type DistanceParams = {
	from: Point
	to: Point
}
