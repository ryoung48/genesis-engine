import type * as THREE from "three"

export interface LabelSymbolParams {
	label: THREE.Object3D
	key: string
	render: () => THREE.Texture | null
	width: number
	height: number
	y: number
}
