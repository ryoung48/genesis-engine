import type { ComputeLanguageAreasParams } from "@/model/history/sim/language-area/types"
import type { GenesisPartition } from "@/model/society/types"

export interface ApplyLanguageShiftParams {
	params: ComputeLanguageAreasParams
	areas: GenesisPartition
}

export interface LanguageShiftEntry {
	culture: number
	fromArea: number
	toArea: number
	share: number
	ratio: number
	pressure: number
}

export interface LanguageShiftDiagnostics {
	cultureCount: number
	areaCountBefore: number
	eligibleCount: number
	eligiblePressures: number[]
	shifts: LanguageShiftEntry[]
}

export interface LanguageShiftResult {
	languages: GenesisPartition
	diagnostics: LanguageShiftDiagnostics
}

export interface CandidatesParams {
	params: ComputeLanguageAreasParams
	areas: GenesisPartition
}

export interface SelectShiftsParams {
	candidates: LanguageShiftEntry[]
	areas: GenesisPartition
	limit: number
}

export interface RewriteAreasParams {
	params: ComputeLanguageAreasParams
	areas: GenesisPartition
	shifts: LanguageShiftEntry[]
}
