import type * as THREE from "three"

/** Screen position and radius of a town's drawing, in pixels. */
export interface TownDisc {
	x: number
	y: number
	radius: number
}

export interface TownDiscsParams {
	groups: readonly (THREE.Group | null)[]
	camera: THREE.PerspectiveCamera | THREE.OrthographicCamera
	width: number
	height: number
}

export interface StampParams {
	town: TownDisc
	field: ClearingField
}

export interface ClearingField {
	values: Uint8Array
	columns: number
	rows: number
	/** Pixels per cell. */
	cell: number
}

export interface ClearingUniforms {
	/** Distance to the nearest town's edge across the screen, bottom row first. */
	clearField: { value: THREE.DataTexture }
	/** Projection of the whole view, also while an export draws it in tiles. */
	clearProjection: { value: THREE.Matrix4 }
	/** World size of one pixel. */
	clearPixel: { value: number }
}

/** Ground that a town's houses take up. */
export interface SprawlClearing {
	at: THREE.Vector3
	/** In radians. */
	reach: number
	/** Whether it is for the farms around the town, which only show from closer by. */
	outlying: boolean
}
