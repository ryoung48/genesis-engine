import type { GenesisNationHierarchy } from "@/model/society/types"

export interface SizeBin {
	low: number
	high: number
}

export interface MeasureAnchorParams {
	leaderLevel: number
	areaKm2: Float32Array
	nations: GenesisNationHierarchy
	previousSeats: Int32Array | null
}

export interface AnchorMeasure {
	leaderLevel: number
	realms: number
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

export interface CalibrationYearParams {
	leaderLevel: number
}

export interface BinOfParams {
	units: number
}

export interface SizeErrorParams {
	areaKm2: Float32Array
	assignment: Int32Array
	seatOf: Int32Array
	leaderLevel: number
}

export interface SizeErrorResult {
	realms: number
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
