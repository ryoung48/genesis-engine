import type { SharedRng } from "@/model/shared/random/rng"
import type { GameState } from "@/model/starreach/state/types"

export type BodyPlacement =
	| { kind: "absolute"; orbit: number; angle: number }
	| { kind: "offset"; anchor: number; orbit: number; angle: number }

export type SpawnBodyParams = {
	state: GameState
	system: number
	classId: string
	placement: BodyPlacement
	deposits: readonly string[]
	// [JUSTIFICATION] 30 of the 76 spawn_planet calls set a size; the others take a size from the class range
	size?: number
	// [JUSTIFICATION] 7 calls set has_ring; the others have no ring
	ring?: boolean
	// [JUSTIFICATION] only a moon has a parent planet; the other bodies orbit the star
	parent?: number
}

export type BodyRef = {
	state: GameState
	body: number
}

export type SetSizeParams = {
	state: GameState
	body: number
	size: number
}

export type SetStarClassParams = {
	state: GameState
	system: number
	starClass: string
}

export type SizeRollParams = {
	classId: string
	rng: SharedRng
}

export type PlaceParams = {
	state: GameState
	placement: BodyPlacement
}

export type Placed = {
	orbit: number
	angle: number
}
