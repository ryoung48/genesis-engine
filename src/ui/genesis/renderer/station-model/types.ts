import type * as THREE from "three"

export type StationMaterialName =
	| "hull"
	| "dark"
	| "rock"
	| "panel"
	| "accent"
	| "light"

export type Vector3Tuple = [number, number, number]

export interface StationPart {
	geometry: THREE.BufferGeometry
	material: StationMaterialName
	position: Vector3Tuple
	rotation: Vector3Tuple
}

export interface RadialPartsInput {
	count: number
	build: (angle: number) => StationPart[]
}
