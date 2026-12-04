import type * as THREE from "three"

export type ScreenPoint = { x: number; y: number }

export type ScreenProjectionParams = {
	point: THREE.Vector3
	copy: number
}

export interface ScreenOverlayFrame {
	context: CanvasRenderingContext2D
	width: number
	height: number
	map: boolean
	project: (params: ScreenProjectionParams) => ScreenPoint | null
}
