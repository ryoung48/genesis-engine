import type {
	Chronicle,
	ChronicleConfig,
	ChronicleLog,
	ChronicleState,
} from "@/model/history/chronicle/types"
import type { GenesisNationHierarchy } from "@/model/society/types"

export interface SizeBin {
	low: number
	high: number
}

export interface MeasureAnchorParams {
	leaderLevel: number
	areaKm2: Float32Array
	nations: GenesisNationHierarchy
	statehoodMask: Uint8Array
	previousSeats: Int32Array | null
}

export interface AnchorMeasure {
	leaderLevel: number
	realms: number
	ownedRealms: number
	ownedLandPct: number
	impliedLandPct: number
	countTarget: number
	countErrorPct: number
	sizeErrorPp: number
	maxUnits: number
	seatRetentionPct: number | null
	familyShares: Record<string, number>
	familyTargets: Record<string, number>
	familyTvPp: number
	colonizers: number
	seats: Int32Array
}

export interface SerializableMeasure extends Omit<AnchorMeasure, "seats"> {
	societyMs: number
	generationMs: number
}

export interface BinOfParams {
	units: number
}

export interface SizeErrorParams {
	areaKm2: Float32Array
	assignment: Int32Array
	statehoodMask: Uint8Array
	leaderLevel: number
}

export interface MaskAtParams {
	statehoodYear: Float64Array
	year: number
}

export interface SizeErrorResult {
	realms: number
	ownedLandPct: number
	impliedLandPct: number
	countTarget: number
	errorPp: number
	maxUnits: number
	totalUnits: number
}

export interface FamilyErrorParams {
	nations: GenesisNationHierarchy
	leaderLevel: number
}

export interface FamilyErrorResult {
	shares: Record<string, number>
	targets: Record<string, number>
	tvPp: number
	colonizers: number
}

export interface WorldMeasureParams {
	seed: number
	leaderLevel: number
	previousSeats: Int32Array | null
}

export interface MeanParams {
	values: number[]
}

export interface WriteStatsParams {
	file: string
	value: unknown
}

export interface LogProgressParams {
	line: string
}

export interface TieShares {
	vassalPct: number
	overlordPct: number
	alliedPct: number
	colonyPct: number
	colonyCount: number
	colonyLandPct: number
}

export interface ColonyDrops {
	chronicle: number
	final: number
	dropped: number
}

export interface ColonyDropsParams {
	seed: number
	leaderLevel: number
}

export interface StructureCheck {
	disconnected: number
	subjectsWithSubjects: number
	endBeforeStart: number
	unmatchedEnds: number
	sampledYears: number
}

interface WorldAnchorReport extends Omit<AnchorMeasure, "seats"> {
	year: number
	ties: TieShares
	identityMismatches: number
}

export interface VariantReport {
	name: string
	errorsPp: number[]
	meanPp: number
	realms: number[]
	ms: number
}

export interface AfterWorldReport {
	seed: number
	generationMs: number
	chronicleMsRuns: number[]
	chronicleMsMedian: number
	steps: number
	eventCount: number
	eventsByKind: Record<string, number>
	inconclusiveWarShare: number
	anchors: WorldAnchorReport[]
	colonyDrops: Record<string, ColonyDrops>
	structure: StructureCheck
	variants: VariantReport[]
}

export interface MeasureWorldParams {
	seed: number
}

export interface TiesParams {
	state: ChronicleState
}

export interface StructureParams {
	chronicle: Chronicle
	years: number[]
}

export interface LogsEqualParams {
	a: ChronicleLog
	b: ChronicleLog
}

export interface MedianParams {
	values: number[]
}

export interface VariantParams {
	name: string
	chronicle: Chronicle
	config: ChronicleConfig
}

export interface EventStatsParams {
	log: ChronicleLog
}

export interface StateBytesParams {
	state: ChronicleState
}

export interface FinalColonizersParams {
	nations: GenesisNationHierarchy | undefined
}
