import type * as THREE from "three"
import type { ClearingUniforms } from "@/ui/genesis/renderer/town-clearings/types"

export interface CreateIconOverlayParams {
	atlas: THREE.Texture
	renderer: THREE.WebGLRenderer
	globe: boolean
	clearings: ClearingUniforms
}

export interface IconSizeParams {
	renderer: THREE.WebGLRenderer
	camera: THREE.Camera
	regionSpacing: number
}
