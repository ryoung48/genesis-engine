import type {
	GalaxySurvey,
	SurveyParams,
} from "@/model/celestial/galaxy/survey/types"
import { GALAXY_SYSTEMS } from "@/model/celestial/galaxy/systems"

function build({
	galaxySeed,
	packed,
	systems,
	capitals,
}: SurveyParams): GalaxySurvey {
	const count = systems.length
	const survey: GalaxySurvey = {
		row: new Int32Array(packed.systemStarOffset.length - 1).fill(-1),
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
	for (const [row, systemIndex] of systems.entries()) {
		survey.row[systemIndex] = row
		const isCapital = capitalSystems.has(systemIndex)
		const { stars } = GALAXY_SYSTEMS.generate({
			galaxySeed,
			systemIndex,
			isCapital,
			packed,
			skipNaming: true,
		})
		for (const [starIndex, star] of stars.entries())
			for (const [bodyIndex, body] of star.bodies.entries()) {
				const rating = body.belt?.resourceRating ?? 0
				if (rating > survey.beltRating[row]!) {
					survey.beltStar[row] = starIndex
					survey.beltBody[row] = bodyIndex
					survey.beltRating[row] = rating
				}
				if (body.group === "jovian" && survey.giantBody[row]! < 0) {
					survey.giantStar[row] = starIndex
					survey.giantBody[row] = bodyIndex
				}
				if (isCapital && !body.isMainWorld) continue
				const worlds = isCapital ? [body] : [body, ...body.moons]
				for (const [index, world] of worlds.entries()) {
					const habitability = world.habitability?.code ?? 0
					if (
						survey.worldBody[row]! >= 0 &&
						habitability <= survey.habitability[row]!
					)
						continue
					survey.worldStar[row] = starIndex
					survey.worldBody[row] = bodyIndex
					survey.worldMoon[row] = index - 1
					survey.habitability[row] = habitability
					survey.diameterKm[row] = world.diameterKm
					survey.landCoverage[row] = world.landCoverage
				}
			}
	}
	return survey
}

export const GALAXY_SURVEY = { build }
