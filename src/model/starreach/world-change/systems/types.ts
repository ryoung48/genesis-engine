import type { SharedRng } from "@/model/shared/random/rng"
import type { GameState } from "@/model/starreach/state/types"

export type SpawnWindow = {
	min: number
	max: number
}

export type SpawnDirection = "none" | "rimwards" | "left" | "right"

export type SpawnOrigin = number | "center" // "center": a spawn_system with no system scope (infernals_effects.txt:3 no_scope) measures from the galaxy centre

export type OriginPointParams = {
	state: GameState
	origin: SpawnOrigin
}

export type SpawnSystemParams = {
	state: GameState
	origin: SpawnOrigin
	initializer: string
	hyperlane: boolean
	// [JUSTIFICATION] 56 of the 116 spawn_system calls in the 4.6.2 files give no distance window; they then place the system anywhere within the galaxy radius of the origin
	distance?: SpawnWindow
	// [JUSTIFICATION] only 37 calls bound the jump distance; max 0 means unbounded
	jumps?: SpawnWindow
	// [JUSTIFICATION] only 36 calls give an orientation arc in degrees (min above max wraps through 0); the others use the full circle
	orientation?: SpawnWindow
	// [JUSTIFICATION] only 14 calls give a direction; the others measure the arc from the +x axis
	direction?: SpawnDirection
}

export type SpawnedSystem = {
	system: number
	bodies: number[]
}

export type StateRef = {
	state: GameState
}

export type NearestParams = {
	state: GameState
	x: number
	y: number
}

export type Nearest = {
	system: number
	distance: number
}

export type SpotParams = {
	state: GameState
	origin: SpawnOrigin
	distance: SpawnWindow
	jumps: SpawnWindow
	orientation: SpawnWindow
	direction: SpawnDirection
	rng: SharedRng
}

export type Spot = {
	x: number
	y: number
	nearest: Nearest | null
}

export type BaseAngleParams = {
	state: GameState
	origin: SpawnOrigin
	direction: SpawnDirection
}

export type DrawParams = {
	state: GameState
	origin: SpawnOrigin
	base: number
	distance: SpawnWindow
	orientation: SpawnWindow
	rng: SharedRng
}

export type JumpsParams = {
	jumps: SpawnWindow
	hops: number
}

export type AppendParams = {
	state: GameState
	x: number
	y: number
	initializer: string
	rng: SharedRng
}

export type GrowParams = {
	state: GameState
	x: number
	y: number
}

export type RollParams = {
	state: GameState
	system: number
	first: number
	count: number
	rng: SharedRng
}
