import type * as THREE from "three"
import type { SettlementMarkerCullingParams } from "@/ui/genesis/renderer/types"
import type {
	LocationSite,
	LocationSiteSet,
} from "@/ui/genesis/shared/location-display/types"

export type MarkerMaterial = THREE.SpriteMaterial | THREE.MeshBasicMaterial

export interface LocationMarkers {
	set: LocationSiteSet
	// Three coordinates for each site in each copy of the map.
	positions: Float32Array
	// One for each copy of the map; the globe has a single one.
	wrapOffsets: readonly number[]
	globe: boolean
	parchment: boolean
	shown: Map<number, THREE.Object3D>
}

export interface LocationMarkerGroup extends THREE.Group {
	markers: LocationMarkers
}

export interface GlobeMarkersParams {
	set: LocationSiteSet
	parchment: boolean
	elevationVisible: boolean
}

export interface MapMarkersParams {
	set: LocationSiteSet
	parchment: boolean
	centerLongitudeDeg: number
	projectionLatitudeDeg: number
}

export interface MarkerObjectParams {
	markers: LocationMarkers
	site: LocationSite
}

export interface CullMarkersParams
	extends Omit<SettlementMarkerCullingParams, "group"> {
	group: LocationMarkerGroup | null
	// Pixels of the drawn picture for each one on screen; more than 1 for an exported map.
	pixelRatio: number
}
