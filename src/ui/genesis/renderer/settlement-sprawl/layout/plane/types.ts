/** A place in the town's own flat frame, in house widths across and up from its marker. */
export type TownPoint = readonly [number, number]

export type TownPath = readonly TownPoint[]

export interface BetweenParams {
	from: TownPoint
	to: TownPoint
	share: number
}

export interface StepParams {
	from: TownPoint
	heading: TownPoint
	length: number
}

export interface PathDistanceParams {
	point: TownPoint
	path: TownPath
}

export interface CrossingParams {
	path: TownPath
	from: TownPoint
	to: TownPoint
}

export interface BendParams {
	from: TownPoint
	to: TownPoint
	/** Sideways swing of the middle, against the length. */
	bow: number
}

export interface PathPointParams {
	path: TownPath
	/** Distance from the start of the path. */
	length: number
}
