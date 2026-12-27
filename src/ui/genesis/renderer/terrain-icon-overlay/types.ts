import type * as THREE from "three"

export interface CreateIconOverlayParams {
	atlas: THREE.Texture
	renderer: THREE.WebGLRenderer
	globe: boolean
}

export interface IconSizeParams {
	renderer: THREE.WebGLRenderer
	camera: THREE.Camera
	regionSpacing: number
}
