import type { GenesisWorld } from "@/model/pipelines/types"
import type { SizeDistribution } from "@/test/history-run/report/statistics/types"

export interface PlacementReportParams {
	world: GenesisWorld
	leaderLevel: number
}

export interface WorldParamsParams {
	leaderLevel: number
}

export interface UniversalChanceParams {
	techLevel: number
}

export interface PlacementCandidateRow {
	province: number
	urbanPopulation: number
	localTechLevel: number
	cradle: boolean
	draw: string | null
	outcome: string
}

export interface PlacementReport {
	leaderLevel: number
	inhabitedProvinces: number
	candidates: PlacementCandidateRow[]
	retainedCandidates: number
	expectedUniversalDraws: number
	foundedCount: number
	folkCount: number
	typeShareByProvince: Record<string, number>
	typeShareByResident: Record<string, number>
	topFourFamilyShareOfStateResidents: number
	foragerViolations: number
	foragerProvincesCrossed: number
	foragerProvinces: number
	foragerProvincesConverted: number
	foundedFaithsWithSeparateTerritories: number
	separateFoundedTerritories: number
	multiFaithCultureShare: number
	outsideMajorityShare: number
	religionStageMs: number | null
	ck3Comparison: {
		universalLandShare: number
		religionCount: number
		familyCount: number
		topFiveReligionsLandShare: number
		provincesPerReligion: SizeDistribution
		foundedProvincesPerReligion: SizeDistribution
	}
}
