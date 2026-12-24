import { HYDROLOGY } from "@/model/climate/classification/hydrology"
import { KOPPEN } from "@/model/climate/classification/koppen"
import { PASTA } from "@/model/climate/classification/pasta"
import { SURFACE_FLOW } from "@/model/climate/ocean/surface-flow"
import { DTR } from "@/model/climate/temperature/dtr"
import { CLIMATEV2_AIR_MASSES } from "@/model/climatev2/air-masses"
import { CLIMATEV2_CLOUDS } from "@/model/climatev2/clouds"
import { CLIMATEV2_HARMONICS } from "@/model/climatev2/harmonics"
import { CLIMATEV2_OUTPUTS } from "@/model/climatev2/outputs"
import { DIURNAL_KERNELS } from "@/model/climatev2/vendor/diurnal.js"
import { TEMPERATURE_KERNELS } from "@/model/climatev2/vendor/temperature.js"
import { DEPOSITS } from "@/model/geography/terrain/deposits"
import { SHORE_EXPOSURE } from "@/model/geography/terrain/shore/exposure"
import { OFF_PATH } from "@/model/pipelines/post-elevation/off-path"
import { TIDAL } from "@/model/pipelines/post-elevation/tidal"
import { LIVESTOCK_VOYAGES } from "@/model/society/farming/livestock-voyages"
import { DESOLATE_CROSSINGS } from "@/model/society/migration/desolate-crossings"
import { TECH_START } from "@/model/society/tech-level/start-year"

// Kernels a pool worker can run, keyed by the task name passed to PARALLEL.mapCells.
export const KERNELS: Record<string, (params: never) => void> = {
	agrarianYears: TECH_START.agrarianYearsKernel,
	desolateCrossings: DESOLATE_CROSSINGS.crossingsKernel,
	nearestShores: LIVESTOCK_VOYAGES.nearestShoresKernel,
	diurnalRangeCells: DTR.diurnalRangeCells,
	hydrologyCells: HYDROLOGY.hydrologyCells,
	koppenCells: KOPPEN.koppenCells,
	pastaZoneCells: PASTA.pastaZoneCells,
	sstFlowMonths: SURFACE_FLOW.sstFlowMonths,
	temperatureHarmonics: CLIMATEV2_HARMONICS.kernel,
	temperatureAirMasses: CLIMATEV2_AIR_MASSES.kernel,
	cloudMonths: CLIMATEV2_CLOUDS.monthsKernel,
	seaIceMonths: TEMPERATURE_KERNELS.seaMonths,
	forcingTables: TEMPERATURE_KERNELS.forcingTables,
	sampleMonths: CLIMATEV2_OUTPUTS.monthsKernel,
	dayCycleTiles: DIURNAL_KERNELS.tiles,
	tidal: TIDAL.kernel,
	offPath: OFF_PATH.kernel,
	depositCells: DEPOSITS.depositCellsKernel,
	shoreSeaExposures: SHORE_EXPOSURE.seaExposuresKernel,
}
