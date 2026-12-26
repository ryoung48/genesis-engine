import type { EpisodicVent } from "@/model/geography/episodic-lid/vents/types"
import type {
	Track,
	TrackFrame,
} from "@/model/geography/squishy-lid/tracks/types"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { PlateMotion } from "@/model/geography/tectonics/plate-motion/types"
import type {
	SimMesh,
	SimSpace,
} from "@/model/geography/tectonics/sim-mesh/types"
import type {
	BoundaryInfo,
	GenesisTerrainFeatures,
} from "@/model/geography/tectonics/types"
import type { WorldSample } from "@/model/geography/tectonics/world-sample/types"
import type { StampedCrater } from "@/model/geography/terrain/craters/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { TectonicPathResult } from "@/model/pipelines/generate-world/types"
import type { PlacedVolcanoes } from "@/model/pipelines/present-tectonics/types"
import type { GenesisParams } from "@/model/pipelines/types"

export interface HeightRange {
	maxElevKm: number
	maxDepthKm: number
}

export interface LidPresentParams {
	simMesh: SimMesh
	sample: WorldSample
	space: SimSpace
	crust: CrustRaster
	motion: PlateMotion
	volcanoes: PlacedVolcanoes
}

export interface RiftBoundaryParams {
	mesh: SphereMesh
	elevation: Float32Array
	stress: Float32Array
}

export interface PlateEdgeLine extends TrackFrame {
	track: Track
}

export interface EdgeSetting {
	line: PlateEdgeLine
	type: number
	stress: number
	ashore: boolean
}

export interface EdgeBoundaryParams {
	mesh: SphereMesh
	elevation: Float32Array
	settings: EdgeSetting[]
	edgeKm: Float64Array
	inlandKm: Float32Array
	liftKm: Float32Array
	reachKm: number
	quiet: number
	ashoreFromKm: number
}

export interface BuildCrustParams {
	space: SimSpace
	seed: number
	sample: WorldSample
}

export interface VentedLidParams {
	mesh: SphereMesh
	params: GenesisParams
	vents: EpisodicVent[]
	crustOf: (params: BuildCrustParams) => CrustRaster
}

export interface MarkFeatureParams {
	region: number
	feature: number
	magnitude: number
}

export type MarkFeature = (params: MarkFeatureParams) => void

export interface ScarLidParams {
	heightKm: Float32Array
	mark: MarkFeature
}

export interface LidPathParams
	extends Pick<
		TectonicPathResult,
		"quakeShare" | "prepareTectonics" | "recordGeology"
	> {
	mesh: SphereMesh
	params: GenesisParams
	heightKm: Float32Array
	boundary: (elevation: Float32Array) => BoundaryInfo
	scar: (params: ScarLidParams) => StampedCrater[]
}

export type FeatureMarkerParams = GenesisTerrainFeatures

export interface RestoreParams {
	heightKm: Float32Array
	groundKm: Float32Array
	share: number
}
