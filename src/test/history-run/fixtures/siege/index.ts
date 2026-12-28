import { vi } from "vitest"
import { ECONOMY } from "@/model/history/sim/engine/economy"
import { EventHeap } from "@/model/history/sim/engine/event-heap"
import { CONQUEST } from "@/model/history/sim/engine/events/battle/conquest"
import { SIEGE } from "@/model/history/sim/engine/events/siege"
import { SIEGE_TROOPS } from "@/model/history/sim/engine/events/siege/troops"
import type { PrepareParams } from "@/model/history/sim/engine/events/siege/troops/types"
import type { Siege } from "@/model/history/sim/engine/events/siege/types"
import { FIELDS } from "@/model/history/sim/engine/fields"
import { MILITARY } from "@/model/history/sim/engine/military"
import { NAVY } from "@/model/history/sim/engine/military/navy"
import { PASSAGE } from "@/model/history/sim/engine/military/passage"
import { STATE } from "@/model/history/sim/engine/state"
import type {
	HistoryState,
	RealmCacheEntry,
	War,
} from "@/model/history/sim/engine/state/types"
import { TECH_EFFECTS } from "@/model/history/sim/engine/tech-effects"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import type {
	SiegeFixture,
	SiegeMockParams,
	SiegeResultParams,
} from "@/test/history-run/fixtures/siege/types"

// Initial eligible target ratios from the saved 204k-world battle-types report.
const CALIBRATION_RATIOS = [
	1.2, 2, 4, 8, 20, 8.433626876656279, 118.8284912341113, 320.4382529310275,
]

const REALM: RealmCacheEntry = {
	population: 100000,
	manpower: 100000,
	coastalManpower: 100000,
	censusVersion: 0,
	techLevel: 1,
	revenue: 100,
	stateMaintenance: 0,
	outputPerHead: 450,
}

const SETTLED_GOVERNMENT = GOVERNMENT_CATALOG.types.findIndex(
	(type) => GOVERNMENT_CATALOG.entries[type].family !== "tribal",
)

function create(): SiegeFixture {
	const war: War = {
		idx: 0,
		attacker: 0,
		defender: 1,
		startTime: 0,
		goal: "conquest",
		backers: [],
		refusedCalls: new Set(),
		originalCrownRuler: -1,
		claimantRuler: -1,
		participants: { 0: "attacker", 1: "defender" },
		entry: { 0: 200, 1: 200 },
		occupied: [],
		battleScore: 0,
		dealConsidered: false,
		allies: new Set(),
		siege: null,
		camps: { attacker: -1, defender: -1 },
		frontTime: 0,
		landing: null,
	}
	const state = {
		time: 0,
		militaryReady: false,
		wars: [war],
		heap: new EventHeap(),
		events: [],
		armyCurrent: new Float64Array([200, 200]),
		shipsCurrent: new Float64Array(2),
		warsByMember: new Map([
			[0, [0]],
			[1, [0]],
		]),
		realmCache: new Map(),
		hierarchyDirty: false,
		governmentType: new Uint8Array(2).fill(SETTLED_GOVERNMENT),
		provinceWaterBody: new Int32Array([-1, -1]),
		popUrbanCurrent: new Float32Array([5000, 5000]),
		popRuralCurrent: new Float32Array([1000000, 1000000]),
		provinceTopography: new Uint8Array(2),
		provinceVegetation: new Uint8Array([3, 3]),
		riverByProvince: new Uint8Array(2),
		occupationCurrent: new Int32Array([-1, -1]),
		militaryTotals: {
			recruited: 0,
			casualties: 0,
			demobilized: 0,
			settled: 0,
			fiscalDiscrepancy: 0,
		},
		navalTotals: {
			decommissions: 0,
			shipsLost: 0,
			crewDeaths: 0,
			reachViolations: 0,
			crossings: 0,
			intercepted: 0,
			turnedBack: 0,
			drowned: 0,
		},
	} as unknown as HistoryState
	return { state, war, caps: [100000, 100000] }
}

function mock({ caps }: SiegeMockParams): void {
	vi.spyOn(STATE, "isSovereign").mockReturnValue(true)
	vi.spyOn(STATE, "getSovereign").mockImplementation(({ p }) => p)
	vi.spyOn(STATE, "getNationProvinces").mockImplementation(({ root }) => [root])
	vi.spyOn(ECONOMY, "realmTechLevel").mockImplementation(({ p }) => caps()[p])
	vi.spyOn(TECH_EFFECTS, "battleQuality").mockReturnValue(1)
	vi.spyOn(TECH_EFFECTS, "fieldArmyKnee").mockImplementation(
		({ techLevel }) => techLevel,
	)
	vi.spyOn(STATE, "getWarAllies").mockReturnValue([])
	vi.spyOn(ECONOMY, "realm").mockReturnValue(REALM)
	vi.spyOn(PASSAGE, "carried").mockReturnValue(Number.POSITIVE_INFINITY)
	vi.spyOn(NAVY, "exposure").mockReturnValue({ ports: 0, hostile: 0 })
	vi.spyOn(FIELDS.prov.population.urban, "set").mockImplementation(
		({ state, p, value }) => {
			state.popUrbanCurrent[p] = value
		},
	)
	vi.spyOn(CONQUEST, "apply").mockReturnValue(undefined)
	vi.spyOn(CONQUEST, "settle").mockReturnValue(false)
}

function result({ state }: SiegeResultParams) {
	return state.events.findLast((note) => note.tag === "siege ended")?.data
}

const OVERWHELMING_ARMY = 1e9

function withoutMilitia(params: PrepareParams): Siege {
	const { state, war, attacker } = params
	const army = state.armyCurrent[attacker]
	state.armyCurrent[attacker] = OVERWHELMING_ARMY
	const siege = SIEGE.prepare(params)
	state.armyCurrent[attacker] = army
	if (!siege) throw new Error("ineligible fixture")
	siege.militia = 0
	siege.startGarrison = MILITARY.totalTroops(
		SIEGE_TROOPS.garrisonOf({ state, war, siege }),
	)
	siege.startBesiegerStrength = MILITARY.totalForce(
		SIEGE_TROOPS.besiegersOf({ state, war, siege }),
	)
	return siege
}

export const SIEGE_FIXTURE = {
	create,
	mock,
	withoutMilitia,
	result,
	ratios: CALIBRATION_RATIOS,
}
