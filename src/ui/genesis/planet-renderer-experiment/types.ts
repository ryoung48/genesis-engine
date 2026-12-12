import type * as THREE from "three"
import type { RockyBodyStyle } from "@/ui/genesis/renderer/rocky-body/types"
import type {
	TectonicPaletteKind,
	TectonicPlanetLayers,
	TectonicPlanetSettings,
	TectonicRotation,
} from "@/ui/genesis/renderer/tectonic-planet/types"
import type { CloudBandStyle } from "@/ui/genesis/renderer/types"

export type PlanetTextureStyle =
	| CloudBandStyle
	| "cratered"
	| "martian"
	| "tectonic"
	| "snowball"
	| "meltball"
	| "sun"
	| "white-dwarf"
	| "neutron-star"

export type PlanetPreviewRockyStyle =
	| "cratered"
	| "martian"
	| "snowball"
	| "meltball"

export type PlanetPreviewSettings = {
	seed: number
	color: string
	style: PlanetTextureStyle
	terrain: TectonicPlanetSettings
	paletteKind: TectonicPaletteKind
	rotation: TectonicRotation
}

export type PlanetPreviewApplyInput = {
	settings: PlanetPreviewSettings
	tectonicLayers: TectonicPlanetLayers | null
	rockySurface: THREE.MeshStandardMaterial | null
}

export type PlanetPreviewRockyLoadInput = {
	settings: PlanetPreviewSettings
	style: RockyBodyStyle
}

export type PlanetPreviewBakeInput = {
	bake: (renderer: THREE.WebGLRenderer) => Promise<void>
	staging: THREE.Object3D
	discard: () => void
	apply: () => void
}

export type TectonicTerrainSlidersInput = {
	terrain: TectonicPlanetSettings
	setTerrain: (terrain: TectonicPlanetSettings) => void
}

export type PlanetPreview = {
	setSettings: (settings: PlanetPreviewSettings) => void
	dispose: () => void
}
