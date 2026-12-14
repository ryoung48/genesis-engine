import type { GenesisWorld } from "@/model/pipelines/types"
import type {
	Distribution,
	SizeDistribution,
} from "@/test/history-run/report/statistics/types"

export interface PeoplesLayer {
	name: string
	assignment: Int32Array
}

export interface PeoplesReportParams {
	world: GenesisWorld
	layers: PeoplesLayer[]
}

export interface PeoplesLayerReport {
	count: number
	provincesPerGroup: SizeDistribution
	landShareBySize: Record<string, number>
	topFiveShare: number
}

export interface LanguageShiftReport {
	cultures: number
	areasBefore: number
	areas: number
	eligible: number
	shifted: number
	shiftedShare: number
	eligibleShare: number
	pressure: Distribution
	shiftedPressure: Distribution
	crossHeritageLanguages: number
	crossHeritageShare: number
}

export interface PeoplesReport {
	inhabitedProvinces: number
	languageShift: LanguageShiftReport
	layers: Record<string, PeoplesLayerReport>
	cultureBorderRoughRatio: number
	cultureBorderLivelihoodRatio: number
	timings: Record<string, number>
}

export interface LayerSummaryParams {
	assignment: Int32Array
	inhabited: Uint8Array
}
