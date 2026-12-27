import type * as THREE from "three"
import type { DiseaseOverlay } from "@/ui/genesis/shared/disease-display/types"

export interface ApplyDiseaseParams {
	mesh: THREE.Mesh
	overlay: DiseaseOverlay | null
}

export interface CornerTintsParams {
	mesh: THREE.Mesh
	overlay: DiseaseOverlay
}

export interface WriteAttributeParams {
	geometry: THREE.BufferGeometry
	name: string
	values: Float32Array
	size: number
}
