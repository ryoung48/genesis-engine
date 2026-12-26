import type { SphereMesh } from "@/model/mesh/types"

type Range = readonly [number, number]

export interface TextureLayer {
	km: number
	octaves: number
	persistence: number
}

export interface TextureParams {
	mesh: SphereMesh
	seed: number
	layer: TextureLayer
}

export interface ShoreTexture {
	layer: TextureLayer
	ampKm: Range
	stretchKm: number
	heldAmpKm: number
}

export interface RoughenShoreParams {
	mesh: SphereMesh
	seed: number
	rough: number
	shore: ShoreTexture
	held: (region: number) => number
	inlandKm: Float32Array
}

export interface GroundTexture {
	plain: {
		layer: TextureLayer
		gain: number
		uplandFrom: number
		uplandKm: number
	}
	highland: { layer: TextureLayer; gain: number; share: number }
	sea: { layer: TextureLayer; ampKm: number; fadeKm: Range }
}

export interface GroundSeeds {
	plain: number
	highland: number
	sea: number
}

export interface GrainsParams {
	mesh: SphereMesh
	seeds: GroundSeeds
	texture: GroundTexture
}

export interface GroundGrains {
	plain: Float32Array
	highland: Float32Array
	sea: Float32Array
}

export interface CoatParams {
	grains: GroundGrains
	rough: number
	texture: GroundTexture
}

export interface PlainAtParams {
	r: number
	km: number
}

export interface SeaAtParams {
	r: number
	outKm: number
}

export interface GroundCoat {
	plainKm: (params: PlainAtParams) => number
	liftGain: (region: number) => number
	seaKm: (params: SeaAtParams) => number
}
