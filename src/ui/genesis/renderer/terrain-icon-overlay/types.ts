import type * as THREE from "three"
import type { TerrainIconSites } from "@/ui/genesis/shared/terrain-icons/types"

export interface GlobeIconsParams {
	sites: TerrainIconSites
	atlas: THREE.Texture
	raised: boolean
}

export interface MapIconsParams {
	sites: TerrainIconSites
	atlas: THREE.Texture
	projectionLatitudeDeg: number
}

export interface BuildIconMeshParams {
	sites: TerrainIconSites
	atlas: THREE.Texture
	positions: Float32Array
	/** Component of each position that points up the page. */
	upAxis: 1 | 2
	/** World distance between neighbouring mesh regions. */
	regionSpacing: number
	globe: boolean
}

export interface IconSizeParams {
	renderer: THREE.WebGLRenderer
	camera: THREE.Camera
	regionSpacing: number
}

export interface HeadStartParams {
	sites: BuildIconMeshParams["sites"]
	i: number
}
