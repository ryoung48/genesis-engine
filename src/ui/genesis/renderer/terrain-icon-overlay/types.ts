import type * as THREE from "three"
import type { GlyphAtlas } from "@/ui/genesis/renderer/terrain-icon-overlay/sheets/types"
import type { ClearingUniforms } from "@/ui/genesis/renderer/town-clearings/types"

export interface CreateIconOverlayParams {
	atlas: GlyphAtlas
	renderer: THREE.WebGLRenderer
	globe: boolean
	clearings: ClearingUniforms
	riversShown: () => boolean
}

export interface IconSizeParams {
	renderer: THREE.WebGLRenderer
	camera: THREE.Camera
	regionSpacing: number
}
