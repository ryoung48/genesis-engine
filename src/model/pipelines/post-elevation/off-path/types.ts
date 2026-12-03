import type { CYCLONES } from "@/model/climate/weather/cyclones"
import type { TORNADOES } from "@/model/climate/weather/tornadoes"
import type { DEPOSITS } from "@/model/geography/terrain/deposits"
import type { HAZARDS } from "@/model/geography/terrain/hazards"
import type { KARST_CAVES } from "@/model/geography/terrain/karst-caves"
import type { SEABED } from "@/model/geography/terrain/seabed"
import type { SHORE } from "@/model/geography/terrain/shore"
import type { StageTiming } from "@/model/shared/timing/types"

type HazardsParams = Parameters<typeof HAZARDS.computeHazards>[0]
type DepositsParams = Parameters<typeof DEPOSITS.compute>[0]
type ShoreParams = Parameters<typeof SHORE.classify>[0]
type SeabedParams = Parameters<typeof SEABED.compute>[0]
type KarstParams = Parameters<typeof KARST_CAVES.compute>[0]
type CycloneParams = Parameters<typeof CYCLONES.computeCycloneRisk>[0]
type TornadoParams = Parameters<typeof TORNADOES.computeTornadoRisk>[0]

export interface OffPathTerrainInputs {
	deposits: DepositsParams
	shore: Omit<ShoreParams, "volcano">
	seabed: Omit<SeabedParams, "shore">
	karst: Omit<KarstParams, "shore" | "volcano">
}

export interface OffPathInputs {
	hazards: HazardsParams
	terrain: OffPathTerrainInputs | null
	cyclones: CycloneParams
	tornadoes: TornadoParams
}

export interface OffPathTerrainResult {
	deposits: ReturnType<typeof DEPOSITS.compute>
	shore: ReturnType<typeof SHORE.classify>
	seabed: ReturnType<typeof SEABED.compute>
	karst: ReturnType<typeof KARST_CAVES.compute>
}

export interface OffPathResult {
	hazards: ReturnType<typeof HAZARDS.computeHazards>
	terrain: OffPathTerrainResult | null
	cycloneRisk: ReturnType<typeof CYCLONES.computeCycloneRisk>
	tornadoRisk: ReturnType<typeof TORNADOES.computeTornadoRisk>
	timings: StageTiming[]
}

export interface OffPathKernelParams extends OffPathInputs {
	output: SharedArrayBuffer
	start: number
	end: number
}
