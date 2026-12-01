import type { GovernmentRealm } from "@/model/history/sim/nations/government/types"
import type { GovernmentFamily, GovernmentType } from "@/model/society/types"

export interface FamilyEligibilityParams {
	realm: GovernmentRealm
	family: GovernmentFamily
	techLevel: number
}

export interface TypeEligibilityParams {
	realm: GovernmentRealm
	type: GovernmentType
	techLevel: number
}

export interface SeatEligibilityParams extends TypeEligibilityParams {
	colony: boolean
}

export interface AssignmentEligibilityParams extends TypeEligibilityParams {
	constraints: GovernmentConstraints | null
}

export interface GovernmentConstraints {
	forcedTribal: Uint8Array
	techLevel: Float32Array
	colonizers: Uint8Array
}
