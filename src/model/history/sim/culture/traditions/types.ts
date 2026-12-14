import type { TraditionTerm } from "@/model/history/sim/culture/traditions/catalog/types"
import type { ReligionDoctrine } from "@/model/people/doctrine/types"
import type { WayOfLifeArrays } from "@/model/society/farming/types"
import type { ProvincePopulation } from "@/model/society/population/types"
import type { GenesisPartition, GenesisProvinces } from "@/model/society/types"

export interface CultureTraditions {
	ethos: Uint8Array
	traditions: Uint8Array
}

export interface AssignTraditionsParams {
	cultures: GenesisPartition
	religions: GenesisPartition
	doctrine: ReligionDoctrine
	provinces: Pick<GenesisProvinces, "count" | "seeds" | "waterAccess">
	population: Pick<ProvincePopulation, "population" | "techLevel">
	wayOfLife: WayOfLifeArrays
	topography: Uint8Array | null
	vegetation: Uint8Array | null
	koppenClimate: Uint8Array | null
	seed: number
}

export interface ProvinceLand {
	topography: string[]
	vegetation: string[]
	cold: Uint8Array
}

export interface CultureMembersParams {
	cultures: GenesisPartition
	population: Pick<ProvincePopulation, "population">
	count: number
}

export interface ProvinceLandParams {
	params: AssignTraditionsParams
}

export interface CultureTermsParams {
	params: AssignTraditionsParams
	land: ProvinceLand
	members: number[]
}

export interface DrawTraditionsParams {
	seed: number
	culture: number
	terms: ReadonlySet<TraditionTerm>
	scale: readonly number[]
}

export interface DrawnTraditions {
	ethos: number
	traditions: number[]
}
