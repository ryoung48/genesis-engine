import { GovernmentConstraints } from "@/model/history/sim/nations/government/eligibility/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { SharedRng } from "@/model/shared/random/rng"
import type {
	GenesisNationHierarchy,
	GenesisProvinces,
	GovernmentFamily,
} from "@/model/society/types"

export interface FrontierGovernmentParams {
	nations: Pick<
		GenesisNationHierarchy,
		"assignment" | "seeds" | "size" | "governmentType" | "nationColonizer"
	>
	provinces: Pick<GenesisProvinces, "regionProvince" | "desolate">
	mesh: Pick<SphereMesh, "numRegions" | "adjOffset" | "adjList">
	isLand: Uint8Array
	settled: Uint8Array
	waterAccess: Uint8Array
	seed: number
	leadingTechLevel: number
	techLevel: Float32Array
	migrationWave: Float32Array | undefined
}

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
	constraints: GovernmentConstraints | null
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

export interface AssignTypesParams {
	realms: GovernmentRealm[]
	family: GovernmentFamily
	leadingTechLevel: number
	result: Uint8Array
	constraints: GovernmentConstraints | null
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
	capitalTechLevel: number
	leadingTechLevel: number
	colony: boolean
	colonizer: boolean
	rng: SharedRng
}
