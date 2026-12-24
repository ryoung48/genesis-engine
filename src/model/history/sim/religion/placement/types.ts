import type { TravelEdges } from "@/model/history/sim/travel-cost/types"
import type { WayOfLifeArrays } from "@/model/society/farming/types"
import type { Route } from "@/model/society/infrastructure/transport/types"
import type { ProvincePopulation } from "@/model/society/population/types"
import type { GenesisPartition, GenesisProvinces } from "@/model/society/types"

export interface PlaceReligionsParams {
	provinces: GenesisProvinces
	population: ProvincePopulation
	urbanPopulation: Float32Array
	wayOfLife: WayOfLifeArrays
	cultures: GenesisPartition
	heritages: GenesisPartition
	// Per province with a colonial settler majority, the province its settlers'
	// religion comes from, else -1. Null in worlds without colonies.
	settlerHome: Int32Array | null
	routes: Route[]
	topography: Uint8Array
	vegetation: Uint8Array
	coastal: Uint8Array
	riverVisible: Uint8Array
	r_xyz: Float32Array
	planetRadiusKm: number
	leaderLevel: number
	seed: number
}

export interface ConvertedForagersParams {
	foraging: Uint8Array
	cultures: Pick<GenesisPartition, "assignment">
	leaderLevel: number
	seed: number
}

export interface SettleReligionsParams {
	assignment: Int32Array
	sources: Int32Array
	settlerHome: Int32Array | null
}

export type CandidateOutcome = "founded" | "branch" | "absorbed" | "thinned"

export interface FoundingCandidate {
	province: number
	urbanPopulation: number
	techLevel: number
	cradle: boolean
	drawnType: number
	outcome: CandidateOutcome
}

export interface ReligionPlacementDiagnostics {
	candidates: FoundingCandidate[]
	founderCount: number
	lineageCount: number
	folkCount: number
	cost: Float64Array
	foragerCrossed: Int32Array
	// Forager provinces whose people took a founded faith.
	foragerConverted: Int32Array
}

export interface ReligionPlacement {
	religions: GenesisPartition
	religionFamilies: Int32Array
	religionTypes: Uint8Array
	diagnostics: ReligionPlacementDiagnostics
}

export interface LabelComponentsParams {
	provinces: GenesisProvinces
	key: Int32Array
}

export interface ProvinceTechLevelParams {
	techLevel: Float32Array
	province: number
}

export interface CandidateSource {
	province: number
	urbanPopulation: number
	cradle: boolean
}

export interface FindCandidatesParams {
	inhabited: Uint8Array
	foraging: Uint8Array
	population: ProvincePopulation
	urbanPopulation: Float32Array
	leaderLevel: number
}

export interface RetainedCandidate extends CandidateSource {
	retained: boolean
}

export interface ThinCandidatesParams {
	candidates: CandidateSource[]
	component: Int32Array
	techLevel: Float32Array
	provinces: GenesisProvinces
	r_xyz: Float32Array
	planetRadiusKm: number
}

export interface FolkReligion {
	source: number
	heritage: number
	forager: boolean
}

export interface BuildFolkParams {
	params: PlaceReligionsParams
	inhabited: Uint8Array
	foraging: Uint8Array
	covered: Int32Array
}

export interface NearSource {
	source: number
	cost: number
}

export interface SelectSourcesParams {
	candidates: RetainedCandidate[]
	edges: TravelEdges
	inhabited: Uint8Array
	foraging: Uint8Array
}

export interface ReachableCostsParams {
	source: number
	edges: TravelEdges
	inhabited: Uint8Array
	maxCost: number
}

export interface SourceSelection {
	accepted: RetainedCandidate[]
	near: Map<number, NearSource[]>
}

export interface SteeredUnit {
	source: number
	residents: number
	channel: number
}

export interface SteerTypesParams {
	units: SteeredUnit[]
	techLevel: Float32Array
	leaderLevel: number
	animisticResidents: number
	totalResidents: number
	seed: number
}

export interface AssignLineagesParams {
	accepted: RetainedCandidate[]
	near: Map<number, NearSource[]>
	typeOf: Map<number, number>
}

export interface Lineages {
	familyOfSource: Map<number, number>
	heads: Set<number>
}

export interface MergeSmallFolkParams {
	provinces: GenesisProvinces
	inhabited: Uint8Array
	key: Int32Array
	component: Int32Array
}

export interface NearestFolkParams {
	provinces: GenesisProvinces
	inhabited: Uint8Array
	start: number[]
	accept: (province: number) => boolean
}

export interface GroupFolkParams {
	provinces: GenesisProvinces
	assignment: Int32Array
	folk: FolkReligion[]
	types: Uint8Array
	firstFamily: number
	seed: number
}

export interface BuildPartitionParams {
	provinces: GenesisProvinces
	assignment: Int32Array
	sources: Int32Array
	religionFamilies: Int32Array
	familyCount: number
	seed: number
}
