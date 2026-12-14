import type { WayOfLifeArrays } from "@/model/society/farming/types"
import type { ProvincePopulation } from "@/model/society/population/types"

export interface LandShareParams {
	population: Pick<ProvincePopulation, "population">
	wayOfLife: WayOfLifeArrays
	provinces: readonly number[]
}

export interface LandShare {
	forage: number
	farm: number
	herd: number
	people: number
}
