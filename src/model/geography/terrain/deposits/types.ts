import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { SimMesh } from "@/model/geography/tectonics/sim-mesh/types"
import type { WorldSample } from "@/model/geography/tectonics/world-sample/types"
import type { ClimateTests } from "@/model/geography/terrain/deposits/climate-tests/types"
import type { DepositShares } from "@/model/geography/terrain/deposits/commodities/types"
import type { GrainFields } from "@/model/geography/terrain/deposits/grain/types"
import type { GroundFields } from "@/model/geography/terrain/deposits/ground/types"
import type { RecordFields } from "@/model/geography/terrain/deposits/record/types"
import type {
	PlacerSources,
	Scene,
	SceneFields,
} from "@/model/geography/terrain/deposits/scene/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface DepositsParams {
	mesh: SphereMesh
	seed: number
	planetRadiusKm: number
	crust: CrustRaster
	simMesh: Pick<SimMesh, "mesh">
	sample: WorldSample
	isLand: Uint8Array
	elevationKm: Float32Array
	rock: Uint8Array
	youngKind: Uint8Array
	glaciated: Uint8Array
	temperatureMonthly: Float32Array
	rainfallMonthly: Float32Array
	flow: Float32Array
	lakeKind: Uint8Array
	coastal: Uint8Array
	sand: Float32Array
}

export interface GenesisDeposits {
	rows: Uint8Array
	shares: DepositShares
	landRegions: number
}

export interface RegionCellsParams {
	mesh: SphereMesh
	simMesh: Pick<SimMesh, "mesh">
	sample: WorldSample
	land: Uint8Array
}

export interface EdgePassesParams {
	numCells: number
	planetRadiusKm: number
}

export interface GridDegreesParams {
	numRegions: number
	planetRadiusKm: number
}

export interface SceneFieldsParams {
	record: RecordFields
	grain: GrainFields
	land: Uint8Array
	numCells: number
	passes: number
	mesh: SphereMesh
}

export interface PlacersParams {
	scene: Scene
	params: DepositsParams
}

export interface SceneInputs {
	seed: number
	planetRadiusKm: number
	gridDeg: number
	thresholds: number[][]
	numRegions: number
	isLand: Uint8Array
	cellOf: Int32Array
	elevationKm: Float32Array
	r_xyz: Float32Array
	fields: SceneFields
	tests: ClimateTests
	ground: GroundFields
	rock: Uint8Array
	youngKind: Uint8Array
	glaciated: Uint8Array
	lakeKind: Uint8Array
	sand: Float32Array
	coastal: Uint8Array
	rows: Uint8Array
	sources: PlacerSources
}

export interface DepositCellsKernelParams extends SceneInputs {
	cells: Int32Array
	start: number
	end: number
}
