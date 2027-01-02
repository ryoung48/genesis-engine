import type { NationEconomy } from "@/model/history/world-frame/types"

export interface NationForceGroup {
	key: string
	name: string
	size: string
	color: string
	units: Array<{ name: string; size: string }>
}

export interface NationForces {
	army: readonly NationForceGroup[] | null
	fleet: readonly NationForceGroup[] | null
}

export interface NationForceTooltipProps {
	groups: readonly NationForceGroup[]
}

export interface BuildNationWikiStatsParams {
	showPopulation: boolean
	showGovernment: boolean
	territoryBasis: "owned" | "controlled"
	totalAreaKm2: number
	totalPopulation: number
	totalUrbanPopulation: number
	provinceCount: number
	// [JUSTIFICATION] A nation can have no recorded ruler at the selected date.
	rulerLabel?: string | null
	governmentSubtype: string | null
	governmentLine: string | null
	governmentColor: string | null
	economy: NationEconomy | null
	forces: NationForces
	yearLabel: string
}

export interface UrbanizationParams {
	totalUrbanPopulation: number
	totalPopulation: number
}
