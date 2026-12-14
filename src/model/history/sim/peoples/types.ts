import type { CultureEdgesParams } from "@/model/history/sim/travel-cost/types"
import type { ProvincePopulation } from "@/model/society/population/types"
import type { GenesisPartition } from "@/model/society/types"

export interface DerivePeoplesParams {
	travel: CultureEdgesParams
	active: Uint8Array
	inhabited: Uint8Array
	population: ProvincePopulation
	seed: number
}

export interface Peoples {
	cultures: GenesisPartition
	heritages: GenesisPartition
}
