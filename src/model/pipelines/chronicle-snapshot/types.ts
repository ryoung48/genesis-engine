import type {
	Chronicle,
	ChronicleConfig,
	ChronicleGraph,
	ChronicleState,
} from "@/model/history/chronicle/types"
import type { SettlementSource } from "@/model/pipelines/settlement-at/types"
import type { StageTiming } from "@/model/shared/timing/types"
import type { GenesisNationHierarchy } from "@/model/society/types"

export interface BuiltAnchors {
	levels: number[]
	years: number[]
	masks: Uint8Array[]
	colonialYear: number
}

export interface AnchorsParams {
	source: SettlementSource
	built: BuiltAnchors | null
	requestedYear: number
	stepYears: number
}

export interface BuildGraphParams {
	source: SettlementSource
}

export interface AnchorCapacityParams {
	source: SettlementSource
	built: BuiltAnchors
	units: Float64Array
	index: number
}

export interface ChronicleAnchorsParams {
	graph: ChronicleGraph
	built: BuiltAnchors
}

export interface AdvanceChronicleParams {
	source: SettlementSource
	seed: number
	built: BuiltAnchors
	previous: Chronicle | null
	untilYear: number
	config: ChronicleConfig
}

export interface SnapshotParams {
	chronicle: Chronicle
	source: SettlementSource
	seed: number
	year: number
	habitability: Float32Array
}

export interface ChronicleSnapshot {
	nations: GenesisNationHierarchy
	realmOf: Int32Array
	statehoodMask: Uint8Array
	overlord: Int32Array
	allies: [number, number][]
	state: ChronicleState
}

export interface MaskCountParams {
	mask: Uint8Array
}

export interface UnitsParams {
	graph: ChronicleGraph
	mask: Uint8Array
}

export interface ProjectedAnchorParams {
	level: number
	units: number
}

export interface ChronicleCache {
	source: SettlementSource
	built: BuiltAnchors
	chronicle: Chronicle
	year: number
}

export interface GenerateChronicleParams {
	source: SettlementSource
	seed: number
	requestedYear: number
	habitability: Float32Array
	cache: ChronicleCache | null
	config: ChronicleConfig
	timings: StageTiming[]
}

export interface GeneratedChronicle {
	cache: ChronicleCache
	snapshot: ChronicleSnapshot
}
