import type * as THREE from "three"
import type { Text } from "troika-three-text"
import type { DiseaseOverlay } from "@/ui/genesis/shared/disease-display/types"

/** A name laid along the longest stretch of an epidemic. Lengths and angles are in radians on the globe. */
export interface DiseaseLabel {
	name: string
	center: THREE.Vector3
	/** Unit vector in the surface, along the text. */
	along: THREE.Vector3
	fontSize: number
	/** Curvature of the baseline; positive sags in the middle. */
	bend: number
}

export interface GatherClusterParams {
	overlay: DiseaseOverlay
	gathered: Uint8Array
	start: number
}

export interface LayoutLabelParams {
	r_xyz: Float32Array
	regions: number[]
	name: string
}

export interface CreateTextParams {
	label: DiseaseLabel
	fontSize: number
	bend: number
	/** Curvature of the ground under the text: 1 on the globe, 0 on the flat map. */
	drape: number
}

export interface BuildGlobeLabelsParams {
	labels: DiseaseLabel[]
	onReady: () => void
}

export interface BuildMapLabelsParams extends BuildGlobeLabelsParams {
	centerLongitudeDeg: number
	projectionLatitudeDeg: number
}

export interface TextGroup {
	group: THREE.Group
	texts: Text[]
}
