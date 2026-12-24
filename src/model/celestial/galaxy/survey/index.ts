import type {
	GalaxySurvey,
	SurveyParams,
} from "@/model/celestial/galaxy/survey/types"
import { GALAXY_WORLDS } from "@/model/celestial/galaxy/worlds"

function build({ worlds, systems, capitals }: SurveyParams): GalaxySurvey {
	const count = systems.length
	const survey: GalaxySurvey = {
		row: new Int32Array(worlds.systemStarOffset.length - 1).fill(-1),
		worldStar: new Uint8Array(count),
		worldBody: new Int32Array(count).fill(-1),
		worldMoon: new Int32Array(count).fill(-1),
		habitability: new Uint8Array(count),
		diameterKm: new Float64Array(count),
		landCoverage: new Float64Array(count),
		beltStar: new Uint8Array(count),
		beltBody: new Int32Array(count).fill(-1),
		beltRating: new Uint8Array(count),
		giantStar: new Uint8Array(count),
		giantBody: new Int32Array(count).fill(-1),
	}
	const capitalSystems = new Set(capitals)
	const jovian = GALAXY_WORLDS.codes.group.encode("jovian")
	for (const [row, systemIndex] of systems.entries()) {
		survey.row[systemIndex] = row
		const isCapital = capitalSystems.has(systemIndex)
		const firstStar = worlds.systemStarOffset[systemIndex]!
		const starCount = worlds.systemStarOffset[systemIndex + 1]! - firstStar
		for (let starIndex = 0; starIndex < starCount; starIndex++) {
			const { start, end } = GALAXY_WORLDS.starRange({
				worlds,
				systemIndex,
				starIndex,
			})
			for (let world = start; world < end; world++) {
				const parent = worlds.parent[world]!
				const position = worlds.position[world]!
				if (parent < 0) {
					const rating = Math.max(0, worlds.resourceRating[world]!)
					if (rating > survey.beltRating[row]!) {
						survey.beltStar[row] = starIndex
						survey.beltBody[row] = position
						survey.beltRating[row] = rating
					}
					if (worlds.group[world] === jovian && survey.giantBody[row]! < 0) {
						survey.giantStar[row] = starIndex
						survey.giantBody[row] = position
					}
				}
				if (
					isCapital &&
					!GALAXY_WORLDS.hasFlag({ worlds, row: world, flag: "mainWorld" })
				)
					continue
				const habitability = Math.max(0, worlds.habitabilityCode[world]!)
				if (
					survey.worldBody[row]! >= 0 &&
					habitability <= survey.habitability[row]!
				)
					continue
				survey.worldStar[row] = starIndex
				survey.worldBody[row] = parent < 0 ? position : worlds.position[parent]!
				survey.worldMoon[row] = parent < 0 ? -1 : position
				survey.habitability[row] = habitability
				survey.diameterKm[row] = worlds.diameterKm[world]!
				survey.landCoverage[row] = worlds.landCoverage[world]!
			}
		}
	}
	return survey
}

export const GALAXY_SURVEY = { build }
