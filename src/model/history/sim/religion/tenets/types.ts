import type { HolySites } from "@/model/history/sim/religion/holy-sites/types"
import type {
	TenetCondition,
	TenetEligibility,
} from "@/model/history/sim/religion/tenets/catalog/types"
import type { ReligionDoctrine } from "@/model/people/doctrine/types"
import type { WayOfLifeArrays } from "@/model/society/farming/types"
import type { ProvincePopulation } from "@/model/society/population/types"
import type { GenesisPartition, GenesisProvinces } from "@/model/society/types"

export interface ReligionTenets {
	tenets: Uint8Array
	syncretism: Int32Array
}

export interface AssignTenetsParams {
	religions: GenesisPartition
	religionTypes: Uint8Array
	religionFamilies: Int32Array
	doctrine: ReligionDoctrine
	holySites: HolySites
	provinces: GenesisProvinces
	population: ProvincePopulation
	wayOfLife: WayOfLifeArrays
	seed: number
}

export interface TenetEligibilityResult {
	rules: ReadonlySet<TenetEligibility>[]
	target: Int32Array
}

export interface TenetLabelParams {
	index: number
	family: string
}

export interface TenetMembersParams {
	religions: GenesisPartition
	count: number
}

export interface SyncretismTargetsParams {
	params: AssignTenetsParams
	members: number[][]
}

export interface SiteShareParams {
	params: AssignTenetsParams
	religion: number
}

export interface SiteShare {
	sites: number
	ocean: number
}

export interface ConditionHoldsParams {
	condition: TenetCondition
	type: number
	chosen: readonly string[]
}

export interface DrawParams {
	params: AssignTenetsParams
	religion: number
	rules: ReadonlySet<TenetEligibility>
}
