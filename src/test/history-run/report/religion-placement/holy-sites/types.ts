import type { GenesisWorld } from "@/model/pipelines/types"

export interface HolySitesReportParams {
	world: GenesisWorld
}

export interface SizeSummary {
	min: number
	median: number
	max: number
}

export interface HolySitesReport {
	religions: number
	sitesPerReligion: { histogram: number[]; mean: number }
	shareInsideOwnLand: number
	multiReligionFamilies: number
	meanFamilyCoreSize: number
	crossFamilyShare: number
	wildShare: number
	doctrineHeadHistogram: Record<string, number>
	headKindHistogram: { none: number; spiritual: number; temporal: number }
	seats: number
	doctrineHeadShare: number
	holySees: number
	otherSeats: number
	theocracy: {
		realms: number
		quota: number
		onLandedSeat: number
		sizes: SizeSummary
	}
	placement: { matched: number; skipped: number; unmatchedPending: number }
	forager: { religions: number; meanSites: number; shareWithSite: number }
	holySiteStageMs: number | null
}

export interface SizesParams {
	nations: number[]
	size: Int32Array
}
