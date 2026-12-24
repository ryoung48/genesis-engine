import type * as THREE from "three"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

/** "surface" replaces the map colours with parchment; "tint" lays them over it like thin ink. */
export type PaperStyle = "off" | "tint" | "surface"

export interface SetPaperStyleParams {
	mesh: THREE.Mesh
	world: SerializedGenesisWorld
	faceToRegion: Int32Array
	style: PaperStyle
}

export interface BlurParams {
	mesh: SerializedGenesisWorld["mesh"]
	values: Float32Array
	passes: number
}
