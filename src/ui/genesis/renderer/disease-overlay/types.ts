import type * as THREE from "three"
import type { DiseaseOverlay } from "@/ui/genesis/shared/disease-display/types"

export interface SetSeverityParams {
	mesh: THREE.Mesh
	overlay: DiseaseOverlay | null
}
