import type * as THREE from "three"
import type { OrbitBody } from "@/model/celestial/orbit-body/types"
import type { SharedRng } from "@/model/shared/random/rng"

export type TectonicPaletteKind = "alien" | "earthlike"

export type TectonicRotation = "spinning" | "tide-locked"

export type TectonicClimateUniforms = {
	tpTideLock: { value: number }
	tpSubstellar: { value: THREE.Vector3 }
}

export type TectonicPaletteInput = {
	seed: number
	hex: number
	paletteKind: TectonicPaletteKind
	barren: boolean
}

export type TectonicPaletteColorsInput = {
	rng: SharedRng
	swatchHue: number
}

export type TectonicPaletteColors = {
	oceanDeep: THREE.Color
	oceanShallow: THREE.Color
	reef: THREE.Color
	floraDeep: THREE.Color
	floraBright: THREE.Color
	desert: THREE.Color
	desertAlt: THREE.Color
	rock: THREE.Color
	ice: THREE.Color
	sky: THREE.Color
	cloud: THREE.Color
	highland: THREE.Color
	hazeStrength: number
}

export type TectonicPalette = TectonicPaletteColors & {
	lava: THREE.Color
	craterSeed: number
	pole: THREE.Vector3
	cloudCover: number
	seedOffset: THREE.Vector3
	cloudOffset: THREE.Vector3
	storms: THREE.Vector4[]
}

export type TectonicPlanetSettings = {
	hydrosphere: number
	concentration: number
	sizeVariety: number
	plates: number
	ruggedness: number
	craters: number
	pressure: number
	temperature: number
}

export type TectonicAtmosphereInput = {
	palette: TectonicPalette
	settings: TectonicPlanetSettings
}

export type TectonicAtmosphere = {
	cloudCover: number
	cloudOpacity: number
	hazeStrength: number
	rimStrength: number
	temperatureOffset: number
	heatDryness: number
}

export type TectonicCloudInput = {
	palette: TectonicPalette
	atmosphere: TectonicAtmosphere
	climateUniforms: TectonicClimateUniforms
}

export type TectonicTerrainUniformsInput = {
	palette: TectonicPalette
	terrain: TectonicPlanetSettings
}

export type TectonicTerrainUniforms = {
	tpSeedOffset: { value: THREE.Vector3 }
	tpSeaLevel: { value: number }
	tpContinentalShare: { value: number }
	tpConcentration: { value: number }
	tpSizeVariety: { value: number }
	tpPlateScale: { value: number }
	tpPole: { value: THREE.Vector3 }
	tpRuggedness: { value: number }
	tpCraterAmount: { value: number }
	craterSeed: { value: number }
}

export type TectonicTerrainBakeInput = {
	renderer: THREE.WebGLRenderer
	terrainUniforms: TectonicTerrainUniforms
	hydrosphere: number
	terrainMap: THREE.WebGLCubeRenderTarget
}

export type WeightedQuantileInput = {
	heights: Float32Array
	fraction: number
}

export type TectonicSurfaceInput = {
	palette: TectonicPalette
	terrainMap: THREE.CubeTexture
	terrainTexel: number
	cloudsInSurface: boolean
	atmosphere: TectonicAtmosphere
	terrainUniforms: TectonicTerrainUniforms
	climateUniforms: TectonicClimateUniforms
}

export type TectonicPlanetInput = {
	seed: number
	hex: number
	paletteKind: TectonicPaletteKind
	barren: boolean
	rotation: TectonicRotation
	substellar: THREE.Vector3
	terrain: TectonicPlanetSettings
	terrainMapSize: number
	cloudsInSurface: boolean
}

export type TectonicPlanetLayers = {
	surface: THREE.MeshStandardMaterial
	clouds: THREE.MeshStandardMaterial
	atmosphere: THREE.ShaderMaterial
	bake: (renderer: THREE.WebGLRenderer) => Promise<void>
	setSunDirection: (worldDirection: THREE.Vector3) => void
	dispose: () => void
}

export type TectonicBodyAttributes = Pick<
	OrbitBody,
	| "atmosphere"
	| "landCoverage"
	| "landDistribution"
	| "continentSizeVariety"
	| "temperatureEstimate"
	| "biosphere"
	| "tideLock"
>

export type TectonicBodyInput = {
	seed: number
	swatchHex: number
	body: TectonicBodyAttributes
	terrainMapSize: number
}
