import type { TechScale } from "@/model/celestial/galaxy/nations/types"
import type { GalaxySurvey } from "@/model/celestial/galaxy/survey/types"

export interface WorldPopulationParams {
	diameterKm: number
	landCoverage: number
	habitability: number
	techLevel: number
}

export interface HomeworldPopulationsParams {
	survey: GalaxySurvey
	capitals: Int32Array
	techScale: TechScale
}
