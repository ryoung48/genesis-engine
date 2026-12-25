import { EPISODIC_VENTS } from "@/model/geography/episodic-lid/vents"
import type { PlateFronts } from "@/model/geography/tectonics/plate-fronts/types"
import type { PlateMotion } from "@/model/geography/tectonics/plate-motion/types"
import { SIM_MESH } from "@/model/geography/tectonics/sim-mesh"
import { SYNTHETIC_PLATES } from "@/model/geography/tectonics/synthetic-plates"
import type { BoundaryInfo } from "@/model/geography/tectonics/types"
import { WORLD_SAMPLE } from "@/model/geography/tectonics/world-sample"
import { HEIGHT_SCALE } from "@/model/geography/terrain/height-scale"
import type { TectonicPathResult } from "@/model/pipelines/generate-world/types"
import type {
	EdgeBoundaryParams,
	FeatureMarkerParams,
	HeightRange,
	LidPathParams,
	LidPresentParams,
	MarkFeature,
	RestoreParams,
	RiftBoundaryParams,
	VentedLidParams,
} from "@/model/pipelines/lid-world/types"
import { PRESENT_TECTONICS } from "@/model/pipelines/present-tectonics"
import type { PresentTectonics } from "@/model/pipelines/present-tectonics/types"
import type { GenesisParams } from "@/model/pipelines/types"
import { UNITS } from "@/model/shared/units"

const DEFAULT_MAX_ELEVATION_M = 6000
const SLIDING = 3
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

function presentVented({
	mesh,
	params,
	vents,
	crustOf,
}: VentedLidParams): PresentTectonics {
	const { seed } = params
	const simMesh = SIM_MESH.get()
	const space = SIM_MESH.space(params.planetRadiusKm)
	const sample = WORLD_SAMPLE.build({ simMesh, mesh })
	const crust = crustOf({ space, seed, sample })
	return present({
		simMesh,
		sample,
		space,
		crust,
		motion: stillLid(mesh.numRegions),
		volcanoes: PRESENT_TECTONICS.raiseVolcanoes({
			space,
			crust,
			seed,
			numRegions: mesh.numRegions,
			plumes: { plumes: [] },
			sites: EPISODIC_VENTS.sites({ space, seed, vents }),
		}),
	})
}

function edgeBoundary({
	mesh,
	elevation,
	settings,
	edgeKm,
	inlandKm,
	liftKm,
	reachKm,
	quiet,
	ashoreFromKm,
}: EdgeBoundaryParams): BoundaryInfo {
	const out = SYNTHETIC_PLATES.buildDummyBoundary({ mesh, elevation })
	const { r_boundaryType, r_stress, r_hasOcean, r_bothOcean } = out
	const pull = (km: number) => Math.max(0, 1 - km / reachKm) ** 2
	for (let r = 0; r < mesh.numRegions; r++) {
		const sea = elevation[r] <= 0
		let type = SLIDING
		let stress = quiet * pull(edgeKm[r])
		let nearest: number = reachKm
		for (const { line, ashore, ...edge } of settings) {
			const across = Math.abs(line.acrossKm[r])
			if (across >= nearest) continue
			if (line.alongKm[r] < 0 || line.alongKm[r] > line.track.lengthKm) continue
			if (ashore && (sea || liftKm[r] < ashoreFromKm)) continue
			nearest = across
			type = edge.type
			stress = edge.stress * pull(across)
		}
		if (stress <= 0) continue
		r_boundaryType[r] = type
		r_stress[r] = stress
		const wet = sea || (type !== SLIDING && inlandKm[r] <= 0)
		r_hasOcean[r] = wet ? 1 : 0
		r_bothOcean[r] = sea ? 1 : 0
	}
	return out
}

function restore({ heightKm, groundKm, share }: RestoreParams): void {
	for (let r = 0; r < heightKm.length; r++)
		heightKm[r] += share * (groundKm[r] - heightKm[r])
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
	presentVented,
	present,
	edgeBoundary,
	restore,
	path,
}
