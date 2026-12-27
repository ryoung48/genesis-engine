export type Paint =
	| "wall"
	| "wallShade"
	| "roof"
	| "roofShade"
	| "trim"
	| "door"
	| "yard"
	| "road"
	| "flag"
	| "ink"

/** Screen position; for a building, where its middle stands on the ground. */
export type Point = readonly [number, number]

export interface Face {
	path: string
	fill: Paint | null
	line: Paint | null
	/** Line width against the outline of the icon. */
	weight: number
}

/** Drawn in order of `depth`, the farthest (lowest) first. */
export interface Solid {
	depth: number
	/** Whether it throws a shadow on the ground. */
	casts: boolean
	faces: readonly Face[]
}

export interface Placed {
	at: Point
	/** Height above the ground where the solid starts. */
	z: number
}

/** `len` and `wide` are half sizes along and across the ridge. */
export interface RoofedShape extends Placed {
	len: number
	wide: number
	high: number
	rise: number
	/** The ridge falls to the right, or to the left when turned. */
	turned: boolean
	detailed: boolean
}

export interface HouseShape extends RoofedShape {
	chimney: boolean
	timbered: boolean
	tiled: boolean
}

export interface BlockShape extends Placed {
	half: number
	high: number
	top: "flat" | "pyramid" | "battlement"
	rise: number
	door: boolean
}

export interface DrumShape extends Placed {
	r: number
	high: number
	top: "dome" | "cone" | "battlement"
	rise: number
	finial: boolean
	door: boolean
}

export interface GateShape extends Placed {
	half: number
	high: number
	top: "battlement" | "tiles" | "eaves"
}

export interface WallShape {
	/** Ground line of the outer side, left to right for the near walls. */
	line: readonly Point[]
	middle: Point
	high: number
	near: boolean
	toothed: boolean
}

export interface PennantShape extends Placed {
	high: number
}

export interface ToothedLineParams {
	from: Point
	to: Point
	teeth: number
	tall: number
}

export interface LocalPoint {
	s: number
	t: number
	z: number
}

export interface ArchParams {
	/** Maps a distance along the wall and a height to the screen. */
	on: (along: number, z: number) => Point
	along: number
	half: number
	from: number
	tall: number
}

export interface CurveParams {
	from: Point
	bend: Point
	to: Point
}

export interface FaceStyle {
	fill: Paint | null
	line: Paint | null
	weight: number
}
