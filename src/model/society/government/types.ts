import type { GovernmentFamily, GovernmentType } from "@/model/society/types"

export type SuccessionSystem = "single_heir" | "election" | "appointment"

export interface NationProfile {
	U: number
	q: number
}

export interface GovernmentEntry {
	label: string
	family: GovernmentFamily
	system: SuccessionSystem
	partitions: boolean
	line: string
	profile: NationProfile
	minProvinces: number
	maxProvinces: number
	minWaterAccess: number
	minHabitability: number
}

export interface GovernmentRowParams {
	type: GovernmentType
	label: string
	family: GovernmentFamily
	system: SuccessionSystem
	line: string
	U: number
	q: number
	// [JUSTIFICATION] Only the two patrimonial tribal types divide the realm.
	partitions?: boolean
	// [JUSTIFICATION] Most types fit a realm of any size.
	minProvinces?: number
	// [JUSTIFICATION] Most types fit a realm of any size.
	maxProvinces?: number
	// [JUSTIFICATION] Only pirate havens need the sea.
	minWaterAccess?: number
	// [JUSTIFICATION] Only peasant communes need fertile land.
	minHabitability?: number
}
