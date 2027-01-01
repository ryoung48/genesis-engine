import type * as THREE from "three"
import type { IconTier } from "@/ui/genesis/renderer/terrain-icon-overlay/placement/types"
import type { ClearingUniforms } from "@/ui/genesis/renderer/town-clearings/types"

export interface CreateIconOverlayParams {
	atlas: THREE.Texture
	renderer: THREE.WebGLRenderer
	globe: boolean
	renderOrder: number
	clearings: ClearingUniforms
}

export interface IconSizeParams {
	renderer: THREE.WebGLRenderer
	camera: THREE.Camera
	regionSpacing: number
}

export interface ShownTier {
	tier: IconTier
	mesh: THREE.Mesh
}
