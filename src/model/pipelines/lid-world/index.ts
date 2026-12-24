import type { PlateFronts } from "@/model/geography/tectonics/plate-fronts/types"
import type { PlateMotion } from "@/model/geography/tectonics/plate-motion/types"
import { SYNTHETIC_PLATES } from "@/model/geography/tectonics/synthetic-plates"
import type { BoundaryInfo } from "@/model/geography/tectonics/types"
import { HEIGHT_SCALE } from "@/model/geography/terrain/height-scale"
import type { TectonicPathResult } from "@/model/pipelines/generate-world/types"
import type {
	FeatureMarkerParams,
	HeightRange,
	LidPathParams,
	LidPresentParams,
	MarkFeature,
	RiftBoundaryParams,
} from "@/model/pipelines/lid-world/types"
import type { PresentTectonics } from "@/model/pipelines/present-tectonics/types"
import type { GenesisParams } from "@/model/pipelines/types"
import { UNITS } from "@/model/shared/units"

const DEFAULT_MAX_ELEVATION_M = 6000
const NO_FRONTS: PlateFronts = {
	edges: {
		count: 0,
		cellA: new Int32Array(0),
		cellB: new Int32Array(0),
		plateA: new Int32Array(0),
		plateB: new Int32Array(0),
		closingCmYr: new Float32Array(0),
		alongCmYr: new Float32Array(0),
		overA: new Uint8Array(0),
	},
	subduction: [],
	ridge: [],
	collision: [],
	rift: [],
	transform: [],
}

function heightRange(params: GenesisParams): HeightRange {
	return {
		maxElevKm: (params.maxElevation ?? DEFAULT_MAX_ELEVATION_M) / 1000,
		maxDepthKm: UNITS.getMaxOceanDepthKm(),
	}
}

function stillLid(numRegions: number): PlateMotion {
	return {
		plates: {
			cellPlate: new Int32Array(numRegions).fill(-1),
			vec: new Map(),
			isOcean: new Set(),
			density: new Map(),
		},
		cmYrPerUnit: 0,
	}
}

function riftBoundary({
	mesh,
	elevation,
	stress,
}: RiftBoundaryParams): BoundaryInfo {
	const boundary = SYNTHETIC_PLATES.buildDummyBoundary({ mesh, elevation })
	for (let r = 0; r < mesh.numRegions; r++) {
		if (stress[r] <= 0) continue
		boundary.r_boundaryType[r] = 2
		boundary.r_stress[r] = stress[r]
		if (elevation[r] > 0) continue
		boundary.r_hasOcean[r] = 1
		boundary.r_bothOcean[r] = 1
	}
	return boundary
}

function present({
	crust,
	volcanoes,
	...rest
}: LidPresentParams): PresentTectonics {
	return {
		...rest,
		crust,
		fronts: NO_FRONTS,
		simFronts: [],
		belts: { footprint: new Uint8Array(crust.numCells), reports: [] },
		past: {
			events: [],
			terraneAge: new Map(),
			seamKm: new Float32Array(crust.numCells),
			cores: 0,
		},
		record: null,
		...volcanoes,
		volcano: null,
	}
}

function featureMarker({
	featureMask,
	dominantFeature,
	dominantMagnitude,
}: FeatureMarkerParams): MarkFeature {
	return ({ region, feature, magnitude }) => {
		featureMask[region] |= 1 << (feature - 1)
		if (magnitude <= dominantMagnitude[region]) return
		dominantMagnitude[region] = magnitude
		dominantFeature[region] = feature
	}
}

function path({
	mesh,
	params,
	heightKm: groundKm,
	boundary,
	scar,
	...rest
}: LidPathParams): TectonicPathResult {
	const n = mesh.numRegions
	const range = heightRange(params)
	const elevation = Float32Array.from(groundKm, (heightKm) =>
		HEIGHT_SCALE.heightKmToElev({ heightKm, ...range }),
	)
	const terrainFeatures = {
		featureMask: new Uint32Array(n),
		dominantFeature: new Uint8Array(n),
		dominantMagnitude: new Float32Array(n),
	}
	return {
		...rest,
		plates: [],
		plateAssignment: new Int32Array(n).fill(-1),
		elevation,
		terrainFeatures,
		boundary: boundary(elevation),
		distFields: SYNTHETIC_PLATES.computeSimpleDistanceFields({
			mesh,
			elevation,
			planetRadiusKm: params.planetRadiusKm,
		}),
		arcRun: undefined,
		scar: (surface) => {
			const heightKm = Float32Array.from(surface, (elev) =>
				HEIGHT_SCALE.elevToHeightKm({ elev, ...range }),
			)
			const eroded = heightKm.slice()
			const craters = scar({ heightKm, mark: featureMarker(terrainFeatures) })
			for (let r = 0; r < n; r++)
				if (heightKm[r] !== eroded[r])
					surface[r] = HEIGHT_SCALE.heightKmToElev({
						heightKm: heightKm[r],
						...range,
					})
			return craters
		},
	}
}

export const LID_WORLD = {
	heightRange,
	stillLid,
	riftBoundary,
	present,
	path,
}
