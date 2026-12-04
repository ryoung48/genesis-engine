import type { SharedRng } from "@/model/shared/random/rng"
import type { NibPen } from "@/ui/conscripts/pen/types"

export type SquarePart =
	| "roof"
	| "tag"
	| "rightWall"
	| "leftLeg"
	| "fullLeft"
	| "floor"
	| "descender"
	| "ascender"
	| "middleLeg"
	| "diagonal"

export type VowelPoint = "dot" | "pair" | "triad" | "bar" | "barDot" | "column"

export interface SquareHand {
	width: number
	height: number
	pointed: boolean
	points: VowelPoint[]
	pen: NibPen
}

export interface SquareParams {
	rng: SharedRng
	hand: SquareHand
}

export interface SquareLetterParams {
	parts: SquarePart[]
	hand: SquareHand
}

export interface PointUnderParams {
	point: VowelPoint
	x: number
}
