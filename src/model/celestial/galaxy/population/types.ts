import type { GalaxyColonies } from "@/model/celestial/galaxy/colonies/types"
import type { TechScale } from "@/model/celestial/galaxy/nations/types"
import type { GalaxyStations } from "@/model/celestial/galaxy/stations/types"
import type { GalaxySurvey } from "@/model/celestial/galaxy/survey/types"

export interface WorldPopulationParams {
	diameterKm: number
	landCoverage: number
	habitability: number
	techLevel: number
}

export interface SurveyedPopulationParams {
	survey: GalaxySurvey
	row: number
	techScale: TechScale
}

export interface ColonyAgesParams {
	colonies: GalaxyColonies
	capitals: Int32Array
	techScale: TechScale
	seed: number
}

export interface ColonyGrowthParams {
	ageYears: number
	lanesFromCapital: number
	capacity: number
}

export interface ColonyPopulationsParams extends ColonyAgesParams {
	survey: GalaxySurvey
}

export interface StationPopulationsParams {
	stations: GalaxyStations
	colonyPopulation: Float64Array
	techScale: TechScale
	seed: number
}
