import type * as THREE from "three"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type { ClearingUniforms } from "@/ui/genesis/renderer/town-clearings/types"
import type { WorldPerPixelParams } from "@/ui/genesis/renderer/types"

export interface SetCoastWavesVisibleParams {
	mesh: THREE.Mesh
	world: SerializedGenesisWorld
	worldPerRadian: number
	visible: boolean
	clearings: ClearingUniforms
}

export interface AttachShoreDistanceParams {
	mesh: THREE.Mesh
	world: SerializedGenesisWorld
}

export interface ShoreDistances {
	/** Radians to the nearest coast, or FAR beyond the waves' reach and on land. */
	regions: Float32Array
	triangles: Float32Array
	/** The triangle on that coast for each region, or -1. */
	nearest: Int32Array
}

export interface ArcParams {
	a: Float32Array
	i: number
	b: Float32Array
	j: number
}

export interface CoastWaveUniforms {
	/** Radians that one pixel of the stroke sizes covers, or 0 to hide the waves. */
	pixel: { value: number }
	/** Turns a point on the globe so that the rows of strokes lie level on screen. */
	frame: { value: THREE.Matrix3 }
	/** Distances to the nearest town, which strokes keep clear of. */
	towns: { value: THREE.Texture | null }
	/** Turns drawn pixels into shares of the screen; 0 in exports, which are drawn in tiles. */
	screen: { value: THREE.Vector2 }
}

export interface LevelStrokesParams {
	frame: THREE.Matrix3
	object: THREE.Object3D
	camera: THREE.Camera
}

export interface WavePixelParams extends WorldPerPixelParams {
	worldPerRadian: number
}
