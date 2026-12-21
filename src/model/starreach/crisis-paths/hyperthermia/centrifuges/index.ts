import type { CentrifugeRef } from "@/model/starreach/crisis-paths/hyperthermia/centrifuges/types"
import { NOMADS } from "@/model/starreach/nomads"
import type { Waystation } from "@/model/starreach/nomads/types"
import { OBJECTIVES } from "@/model/starreach/crisis-paths/objectives"

const BUILDING = "gravitational-centrifuge" // common/starbase_buildings/00_starbase_buildings.txt:2974
const MODULE = "waystation-gravitational-centrifuge" // common/starbase_modules/00_waystation_modules.txt:4146
const FIRST_LEVEL = "waystation-1"
const OBJECTIVE = "crisobj-entropy-starbase" // events/infernals_crisis_events.txt:1293-1319 infernals.2000, once per centrifuge each month

function lose({ state, record }: CentrifugeRef): void {
	for (const base of state.starbases.bases) {
		if (base.empire !== record.empire) base.buildings = base.buildings.filter((building) => building !== BUILDING) // infernals.2003 (events/infernals_crisis_events.txt:1481-1505): a new controller without the perk loses the building
	}
}

function waystations({ state, record }: CentrifugeRef): Waystation[] {
	return state.actors.nomads.waystations.filter((station) => station.empire === record.empire && station.level !== FIRST_LEVEL) // has_starbase_size >= starbase_waystation_2 (events/infernals_crisis_events.txt:1295-1302)
}

function waystationSystems({ state, record }: CentrifugeRef): number[] {
	return waystations({ state, record }).map((station) => station.system)
}

function month({ state, record }: CentrifugeRef): void {
	lose({ state, record })
	const built = NOMADS.isNomad({ state, empire: record.empire })
		? waystations({ state, record }).filter((station) => station.modules.includes(MODULE)).length
		: state.starbases.bases.filter((base) => base.empire === record.empire && base.buildings.includes(BUILDING)).length
	OBJECTIVES.complete({ state, record, id: OBJECTIVE, times: built })
}

export const HYPERTHERMIA_CENTRIFUGES = { month, waystationSystems }
