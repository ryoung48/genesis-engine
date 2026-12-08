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
	tribalAllowed: boolean
	rng: SharedRng
}

export interface DrawTableParams {
	leadingTechLevel: number
}

interface DrawOption {
	type: GovernmentType
	share: number
}

export interface DrawFamily {
	family: GovernmentFamily
	share: number
	options: DrawOption[]
}

export interface DrawTable {
	leadingTechLevel: number
	families: DrawFamily[]
	colonial: DrawFamily
}

export interface DrawGovernmentParams {
	table: DrawTable
	size: number
	colony: boolean
	rng: SharedRng
}
