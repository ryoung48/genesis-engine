import type { SphereMesh } from "@/model/mesh/types"

export interface HighlandsParams {
	mesh: SphereMesh
	coarseMesh: SphereMesh
	coarsePlate: Int32Array
	coarsePlateIsOcean: Set<number>
	seed: number
	landCoverage: number
	roughness: number
	maxElevKm: number
}

export interface OutlineParams {
	coarseMesh: SphereMesh
	coarsePlate: Int32Array
	coarsePlateIsOcean: Set<number>
}

export interface CarryOutlineParams {
	mesh: SphereMesh
	coarseMesh: SphereMesh
	outline: Float32Array
}

export interface ShoreLevelParams {
	mesh: SphereMesh
	inlandKm: Float32Array
	landCoverage: number
}

export interface Highlands {
	inlandKm: Float32Array
	heightKm: Float32Array
}
