import type * as THREE from "three"
import type { IconPlacement } from "@/ui/genesis/renderer/terrain-icon-overlay/placement/types"

export interface BuildIconOverlayParams {
	placement: IconPlacement
	atlas: THREE.Texture
	renderer: THREE.WebGLRenderer
	globe: boolean
}

export interface IconSizeParams {
	renderer: THREE.WebGLRenderer
	camera: THREE.Camera
	regionSpacing: number
}
