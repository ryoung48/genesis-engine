import type { SphereMesh } from "@/model/mesh/types"
import type { Crossing } from "@/model/society/migration/desolate-crossings/types"
import type { SeaLink } from "@/model/society/migration/sea-links/types"
import type { GenesisProvinces } from "@/model/society/types"

export type MigrationEdgeKind = "land" | "sea" | "shelf"

export interface OriginHint {
	lonDeg: number
	latDeg: number
}

export interface MigrationParams extends MigrationPreparationParams {
	gateYears: readonly number[]
}

export interface MigrationPreparation {
	active: Uint8Array
	landGraph: GenesisProvinces
	walk: WalkGraph
	componentId: MigrationResult["componentId"]
	landmassKm2: Float64Array
	suitability: Float64Array
	origin: number
	originKm: Float64Array
	crossings: Crossing[][]
	seaLinks: SeaLink[][]
	walkSeaLinks: SeaLink[][]
	walkShelfLinks: SeaLink[][]
	provinceDistance: (from: number, to: number) => number
	horizonYear: number
	diagnostics: MigrationResult["diagnostics"]
}

export interface MigrationSpreadParams {
	preparation: MigrationPreparation
	gateYears: readonly number[]
}

export interface MigrationPreparationParams {
	provinces: GenesisProvinces
	habitability: Float32Array
	mesh: Pick<
		SphereMesh,
		"numRegions" | "r_xyz" | "adjOffset" | "adjList" | "regionArea"
	>
	isLand: Uint8Array
	elevationKm: Float32Array
	temperatureC: Float32Array
	rainfallMm: Float32Array
	originHint: OriginHint | null
	planetRadiusKm: number
	seed: number
	horizonYear: number
}

export interface TransitParams {
	sourceArrival: number
	sourceOriginKm: number
	distanceKm: number
	meanSuitability: number
	destinationLandmassKm2: number
	corridorBonus: number
	kind: MigrationEdgeKind
}

export interface MigrationEdge {
	destination: number
	distanceKm: number
	kind: MigrationEdgeKind
}

export interface SettleParams {
	edge: MigrationEdge
	arrival: number
}

export interface MigrationDiagnostics {
	seaEdges: number
	shelfEdges: number
	landEdges: number
	seaLengthQuantiles: number[]
	waterEdgeQuantiles: number[]
	nominalSpacingKm: number
	gateSensitivityCounts: number[]
	suitabilityScale: number
}

export interface CradleChoice {
	province: number
	selectionYear: number
	arrivalYear: number
	residenceYears: number
	nearestDistanceKm: number
}

export interface MigrationResult {
	origin: number
	arrivalYear: Int32Array
	continuousArrival: Float64Array
	areaKm2: Float32Array
	predecessor: Int32Array
	edgeKind: Uint8Array
	arrivalTier: Uint8Array
	order: Int32Array
	migrationWave: Float32Array
	suitability: Float64Array
	componentId: Int32Array
	contactYear: Int32Array
	diagnostics: MigrationDiagnostics
}

export interface BoundedTransitParams extends TransitParams {
	// The arrival the edge has to beat to matter.
	before: number
}

export type LandTransitParams = Omit<BoundedTransitParams, "kind">

export interface MigrationOutput {
	result: MigrationResult
	landGraph: GenesisProvinces
	seaLinks: SeaLink[][]
}

export interface HorizonParams {
	continuousArrival: Float64Array
	desolate: Uint8Array
	horizonYear: number
}

export interface WaveParams {
	year: number
	horizonYear: number
}

export interface CapabilityParams {
	distanceKm: number
}

export interface TargetParams {
	destinationLandmassKm2: number
}

export interface CradleSpacingParams {
	planetRadiusKm: number
}

export interface RampYearsParams {
	arrivalYear: Int32Array
	desolate: Uint8Array
}

export interface RoutesParams {
	provinces: GenesisProvinces
	r_xyz: Float32Array
	arrivalYear: Int32Array
	predecessor: Int32Array
}

export interface DisplayTreeParams {
	provinces: GenesisProvinces
	r_xyz: Float32Array
	predecessor: Int32Array
	reached: Uint8Array
}

export interface DisplayTree {
	parent: Int32Array
	order: number[]
}

export interface MigrationTrunk {
	provinces: number[]
	sizes: number[]
	years: number[]
}

export interface MigrationMilestone {
	province: number
	year: number
}

export interface MigrationRoutes {
	trunks: MigrationTrunk[]
	milestones: MigrationMilestone[]
}

export interface CradlesParams {
	provinces: GenesisProvinces
	arrivalYear: Int32Array
	siteScore: Float32Array
	r_xyz: Float32Array
	planetRadiusKm: number
}

export interface MatureScoreParams {
	siteScore: number
	arrivalYear: number
	year: number
}

export interface ActiveCradlesParams {
	cradles: CradleChoice[]
	year: number
}

export interface HeldCoreParams {
	provinces: GenesisProvinces
	suitability: Float64Array
	settled: Uint8Array
	siteScore: Float32Array
	heldWeight: Float32Array
	activeCradles: number[]
	fallbackSource: number
	required: Uint8Array
	count: number
	r_xyz: Float32Array
	planetRadiusKm: number
}

export interface ApportionParams {
	weights: number[]
	count: number
}

export interface GrowHeldParams {
	provinces: GenesisProvinces
	suitability: Float64Array
	settled: Uint8Array
	mask: Uint8Array
	sources: number[]
	budgets: Int32Array
	count: number
	r_xyz: Float32Array
	planetRadiusKm: number
}

export interface CoreSeedsParams {
	provinces: GenesisProvinces
	settled: Uint8Array
	siteScore: Float32Array
	activeCradles: number[]
	r_xyz: Float32Array
	planetRadiusKm: number
}

export interface BestSpacedParams {
	provinces: GenesisProvinces
	nearest: Float64Array
	spacingKm: number
	value: (province: number) => number
}

export interface AddNearestParams {
	provinces: GenesisProvinces
	nearest: Float64Array
	site: number
	r_xyz: Float32Array
	planetRadiusKm: number
}

export interface IndexLinksParams {
	count: number
	links: SeaLink[]
}

export interface WalkGraph {
	adjOffset: Int32Array
	adjList: Int32Array
	componentId: Int32Array
	componentCount: number
}
