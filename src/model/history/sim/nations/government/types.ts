import type { SharedRng } from "@/model/shared/random/rng"
import type {
	GenesisNationHierarchy,
	GovernmentFamily,
	GovernmentType,
} from "@/model/society/types"

export interface GovernmentRealm {
	nation: number
	capital: number
	size: number
	waterAccess: number
}

export interface GovernmentInputs {
	seed: number
	seeds: ArrayLike<number>
	size: Int32Array
	waterAccess: Uint8Array
}

export interface AssignGovernmentParams extends GovernmentInputs {
	leadingTechLevel: number
	migrationWave: Float32Array | undefined
}

export interface TribalWeightParams {
	size: number
	wave: number
}

export interface TribalDrawParams {
	realms: GovernmentRealm[]
	count: number
	migrationWave: Float32Array | undefined
	seed: number
}

export interface FixGovernmentParams {
	nations: Pick<
		GenesisNationHierarchy,
		"seeds" | "size" | "nationColonizer" | "governmentType" | "assignment"
	>
	colonyRoot: Int32Array
	techLevel: Float32Array
	leadingTechLevel: number
	seed: number
	waterAccess: Uint8Array
}

export type SettleGovernmentParams = Omit<FixGovernmentParams, "colonyRoot">

export interface AssignTypesParams {
	realms: GovernmentRealm[]
	family: GovernmentFamily
	leadingTechLevel: number
	result: Uint8Array
	allows: (params: AssignEligibilityParams) => boolean
}

export interface TypeEligibilityParams {
	realm: GovernmentRealm
	type: GovernmentType
	techLevel: number
}

export interface SeatEligibilityParams extends TypeEligibilityParams {
	colony: boolean
}

export interface GovernmentSwapParams {
	realm: GovernmentRealm
	partners: GovernmentRealm[]
	tribalPartner: boolean
	types: Uint8Array
	techLevel: Float32Array
}

export interface ProvinceGovernmentsParams {
	assignment: Int32Array
	nationTypes: Uint8Array
	governmentType: Uint8Array
}

export interface FamilyEligibilityParams {
	realm: GovernmentRealm
	family: GovernmentFamily
	techLevel: number
}

export interface RerollGovernmentParams {
	realm: GovernmentRealm
	capitalTechLevel: number
	leadingTechLevel: number
	colony: boolean
	rng: SharedRng
}

export interface PendingNations {
	nations: Pick<
		GenesisNationHierarchy,
		"seeds" | "size" | "nationColonizer" | "assignment"
	> & { governmentType: Uint8Array; pendingTheocracy: Uint8Array }
	techLevel: Float32Array
	waterAccess: Uint8Array
	leadingTechLevel: number
}

export type TheocracyCapitalsParams = PendingNations

export interface PlaceTheocraciesParams extends PendingNations {
	seatProvinces: readonly number[]
}

export interface TheocracyPlacement {
	matched: Int32Array
	skipped: Int32Array
	unmatched: Int32Array
}

export interface AssignedGovernments {
	types: Uint8Array
	pending: Uint8Array
}

export interface AssignEligibilityParams {
	realm: GovernmentRealm
	type: GovernmentType
}

export interface HoldsTheocracyParams {
	realm: GovernmentRealm
	techLevel: number
	leadingTechLevel: number
}

export interface FindPartnerParams {
	target: GovernmentRealm
	partners: GovernmentRealm[]
	types: Uint8Array
	techLevel: Float32Array
}

export interface SovereignRealmsParams {
	nations: PendingNations["nations"]
	waterAccess: Uint8Array
}

export interface NationTypesParams {
	nations: Pick<PendingNations["nations"], "seeds" | "governmentType">
}
