import { MIGRATION } from "@/model/society/migration"
import type {
	PlanetYearsParams,
	RebasedCalendar,
	RebaseParams,
} from "@/model/society/planet-calendar/types"
import { TECH_START } from "@/model/society/tech-level/start-year"

// Earth's leading powers stand at TL 2.5 around 1 CE, so each planet counts its
// years from when its own leading TL reaches 2.5.
const ANCHOR_LEADING_TECH_LEVEL = 2.5
const ANCHOR_YEAR = 1

function _shiftYears({ years, offset }: PlanetYearsParams): Int32Array {
	return Int32Array.from(years, (year) =>
		year === MIGRATION.sentinel ? year : year + offset,
	)
}

// Migration and farming are simulated on their own fixed timeline; this moves
// every year they produce onto the planet's calendar.
function rebase({
	migration,
	farming,
	cradles,
	graph,
	startYear,
	horizonYear,
}: RebaseParams): RebasedCalendar {
	const offset =
		ANCHOR_YEAR -
		TECH_START.targetYear({
			farming: farming.startClock,
			areaKm2: migration.areaKm2,
			graph,
			horizonYear,
			target: ANCHOR_LEADING_TECH_LEVEL,
		})
	const shift = (years: Int32Array) => _shiftYears({ years, offset })
	return {
		startYear: startYear + offset,
		arrivalYear: shift(migration.arrivalYear),
		contactYear: shift(migration.contactYear),
		cradles: cradles.map((cradle) => ({
			...cradle,
			selectionYear: cradle.selectionYear + offset,
			arrivalYear: cradle.arrivalYear + offset,
		})),
		farming: {
			...farming,
			farmingYear: shift(farming.farmingYear),
			adoptionYear: shift(farming.adoptionYear),
			herdYear: shift(farming.herdYear),
			herdAdoptionYear: shift(farming.herdAdoptionYear),
			settledYear: shift(farming.settledYear),
			startClock: {
				...farming.startClock,
				settledYear: shift(farming.startClock.settledYear),
				adoptionYear: shift(farming.startClock.adoptionYear),
				herdAdoptionYear: shift(farming.startClock.herdAdoptionYear),
			},
			hearths: farming.hearths.map((hearth) => ({
				...hearth,
				startYear: hearth.startYear + offset,
			})),
			summary: {
				...farming.summary,
				pastoralYear: farming.summary.pastoralYear + offset,
				livestockKnotYears: farming.summary.livestockKnotYears.map(
					(year) => year + offset,
				),
			},
		},
	}
}

export const PLANET_CALENDAR = {
	rebase,
}
