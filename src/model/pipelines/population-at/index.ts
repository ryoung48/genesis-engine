import type {
	PopulationAt,
	PopulationAtParams,
} from "@/model/pipelines/population-at/types"
import { SETTLEMENT_AT } from "@/model/pipelines/settlement-at"
import { TRADE_GOODS } from "@/model/society/infrastructure/trade/trade-goods"
import { PLANET_CALENDAR } from "@/model/society/planet-calendar"
import { POPULATION } from "@/model/society/population"
import type { ProvincePopulation } from "@/model/society/population/types"
import { TECH_LEVEL } from "@/model/society/tech-level"
import { TECH_START } from "@/model/society/tech-level/start-year"

function at({ inputs, leaderLevel }: PopulationAtParams): PopulationAt {
	const { settlement } = inputs
	const { provinces, migration, farming, cradles } = settlement
	const startYear = TECH_START.startYear({
		farming: farming.startClock,
		areaKm2: migration.areaKm2,
		graph: provinces,
		horizonYear: settlement.horizonYear,
		leaderLevel,
	})
	const held = SETTLEMENT_AT.at({
		source: settlement,
		startYear,
		leaderLevel,
	})
	const { settledMask, agrarianShare, wayOfLife } = held
	const statehoodMask =
		TECH_LEVEL.hasNations({ leaderLevel }) && provinces.count > 0
			? SETTLEMENT_AT.held({
					source: settlement,
					startYear,
					leaderLevel,
					settlement: held,
					required: new Uint8Array(provinces.count),
				})
			: undefined
	const demography = POPULATION.computePopulation({
		provinces,
		landmarks: inputs.landmarks,
		climateZones: inputs.climateZones,
		vegetation: inputs.vegetation,
		topography: inputs.topography,
		oceanCoastal: inputs.oceanCoastal,
		lakeCoastal: inputs.lakeCoastal,
		riverVisible: inputs.riverVisible,
		seed: inputs.seed,
		mesh: inputs.mesh,
		planetRadiusKm: inputs.planetRadiusKm,
		leaderLevel,
		migrationWave: migration.migrationWave,
		settlementWave: held.wave,
		migrationFalloff: TECH_LEVEL.migrationFalloff({ leaderLevel }),
		densityWeights: wayOfLife
			? Float32Array.from(
					wayOfLife.density,
					(density, province) => density * migration.areaKm2[province],
				)
			: undefined,
	})
	const calendar = cradles
		? PLANET_CALENDAR.rebase({
				migration,
				farming,
				cradles,
				graph: provinces,
				startYear,
				horizonYear: settlement.horizonYear,
			})
		: null
	const population: ProvincePopulation = {
		...demography,
		migrationWave: migration.migrationWave,
		startYear: calendar?.startYear ?? startYear,
		...(calendar && {
			arrivalYear: calendar.arrivalYear,
			contactYear: calendar.contactYear,
			predecessor: migration.predecessor,
			settlementOrder: migration.order,
			cradles: calendar.cradles,
			migrationDiagnostics: migration.diagnostics,
		}),
	}
	const tradeGoods = inputs.locations
		? TRADE_GOODS.computeTradeGoods({
				seed: inputs.seed,
				locations: inputs.locations,
				provinces,
				climateZones: inputs.climateZones,
				vegetation: inputs.vegetation,
				topography: inputs.topography,
				coastal: inputs.coastal,
				numRegions: inputs.mesh.numRegions,
				pastaClimate: inputs.pastaClimate,
				r_xyz: inputs.mesh.r_xyz,
				regionLandmark: inputs.landmarks.regionLandmark,
				leaderTechLevel: leaderLevel,
				wayOfLife: wayOfLife
					? {
							farm: wayOfLife.farm,
							herd: wayOfLife.herd,
							density: wayOfLife.density,
							herdAdoptionYear: farming.herdAdoptionYear,
							startYear,
						}
					: null,
			})
		: undefined
	return {
		population,
		farming: calendar?.farming ?? farming,
		tradeGoods,
		settledMask,
		agrarianShare,
		statehoodMask,
		settlementYear: startYear,
	}
}

export const POPULATION_AT = { at }
