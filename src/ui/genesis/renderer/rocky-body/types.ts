import type * as THREE from "three"

export type RockyBodyStyle = "cratered" | "martian" | "icy" | "molten"

export type RockyBodyInput = {
	style: RockyBodyStyle
	seed: number
	hex: number
	terrainMapSize: number
}

export type RockyBodyLayers = {
	surface: THREE.MeshStandardMaterial
	bake: (renderer: THREE.WebGLRenderer) => Promise<void>
}

export type RockyBodyStyleConfig = {
	define: string
	craterLayers: number
	craterOdds: number
	craterBaseScale: number
	erosion: number
	darkTint: THREE.Color
}

export type RockyTerrainUniforms = {
	rbOffset: { value: THREE.Vector3 }
	rbCraterLayers: { value: number }
	rbCraterBaseScale: { value: number }
	rbErosion: { value: number }
	rbDichotomyAxis: { value: THREE.Vector3 }
	rbVolcanoes: { value: THREE.Vector4[] }
	rbCraterOdds: { value: number }
	rbCanyonNormal: { value: THREE.Vector3 }
	rbCanyonAlong: { value: THREE.Vector3 }
}

export type RockySurfaceInput = {
	hex: number
	define: string
	darkTint: THREE.Color
	terrainMap: THREE.CubeTexture
	terrainTexel: number
}

export type RockyTerrainUniformsInput = RockyBodyInput & {
	config: RockyBodyStyleConfig
}

export type RockyBakeMaterialInput = RockyTerrainUniforms & {
	config: RockyBodyStyleConfig
}
