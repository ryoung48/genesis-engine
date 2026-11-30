import type { GenesisOceanCurrents } from "@/model/climate/types"
import type { WindVectors } from "@/model/climate/weather/wind/types"
import type { DiurnalCells } from "@/model/climatev2/diurnal/types"
import type { ClimateTiming } from "@/model/climatev2/timing/types"
import type { CirculationBelts } from "@/model/climatev2/vendor/circulation.js"
import type { ClimateBudget } from "@/model/climatev2/vendor/climate.js"
import type { ClimateOrbit } from "@/model/climatev2/vendor/insolation.js"
import type { SphereMesh } from "@/model/mesh/types"
import type { GenesisParams } from "@/model/pipelines/types"

export interface ClimateV2Input {
	mesh: SphereMesh
	elevationKm: Float32Array
	isLand: Uint8Array
	orbit: ClimateOrbit
	seed: number
	diagnostics: boolean
	procedural: boolean
}

export interface ClimateV2Diagnostics {
	seaIceMonthly: Float32Array
	snowIceShare: Float32Array
	radiation: ClimateBudget
}

export interface ClimateV2Circulation {
	itczLatMonthly: Float32Array
	belts: CirculationBelts[]
}

export interface ClimateV2Cells {
	circulation: ClimateV2Circulation
	cloudCoverMonthly: Float32Array
	seaIceMonths: Uint8Array
	temperatureMonthly: Float32Array
	rainfallMonthly: Float32Array
	rainfallAnnual: Float32Array
	wind: WindVectors
	windUMonthly: Float32Array
	windVMonthly: Float32Array
	oceanCurrents: GenesisOceanCurrents
	diagnostics: ClimateV2Diagnostics | null
	diurnalRange: DiurnalCells
	koppen: Uint8Array
	timing: ClimateTiming[]
}

export interface ClimateV2WorldParams {
	mesh: SphereMesh
	elevationKm: Float32Array
	isLand: Uint8Array
	params: GenesisParams
	procedural: boolean
}

export interface ClimateV2ClimateParams {
	mesh: SphereMesh
	params: GenesisParams
	v2: Pick<
		ClimateV2Cells,
		"cloudCoverMonthly" | "seaIceMonths" | "temperatureMonthly"
	> & {
		diurnalRange: Pick<ClimateV2Cells["diurnalRange"], "monthly">
	}
}

export interface LockedClimateCells {
	timing: ClimateTiming[]
	cloudCoverMonthly: Float32Array
	seaIceMonths: Uint8Array
	diurnalRange: { monthly: Float32Array; annual: Float32Array }
	petMonthly: Float32Array
	temperatureMonthly: Float32Array
	rainfallMonthly: Float32Array
	rainfallAnnual: Float32Array
	wind: WindVectors
	windUMonthly: Float32Array
	windVMonthly: Float32Array
	oceanCurrents: GenesisOceanCurrents
}

export interface ZonalSeaAnomalyParams {
	mesh: SphereMesh
	isLand: Uint8Array
	temperatureMonthly: Float32Array
}
