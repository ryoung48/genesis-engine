import type { SharedRng } from "@/model/shared/random/rng"
import type {
	GovernmentAuthority,
	GovernmentAxes,
	GovernmentForm,
} from "@/model/society/government/types"
import type { GenesisNationHierarchy } from "@/model/society/types"

export interface GovernmentRealm {
	nation: number
	capital: number
	size: number
}

export interface GovernmentInputs {
	seed: number
	seeds: ArrayLike<number>
	size: Int32Array
}

export interface AssignGovernmentParams extends GovernmentInputs {
	leadingTechLevel: number
	migrationWave: Float32Array | undefined
	waterAccess: Uint8Array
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
	techLevel: Float32Array
	leadingTechLevel: number
	seed: number
}

export interface AssignAxesParams {
	realms: GovernmentRealm[]
	form: GovernmentForm
	leadingTechLevel: number
	result: Uint8Array
}

export interface EligibilityParams {
	size: number
	form: GovernmentForm
	authority: GovernmentAuthority
	techLevel: number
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

export interface RerollGovernmentParams {
	realm: GovernmentRealm
	current: GovernmentAxes
	capitalTechLevel: number
	leadingTechLevel: number
	colony: boolean
	colonizer: boolean
	rng: SharedRng
}

export interface WeightedChoiceParams<Value> {
	values: Value[]
	leading: number[]
	local: number[]
	rng: SharedRng
}
