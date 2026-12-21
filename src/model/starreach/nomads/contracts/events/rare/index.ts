import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { NOMAD_EVENT_SHARED } from "@/model/starreach/nomads/contracts/events/shared"
import type { RareRef } from "@/model/starreach/nomads/contracts/events/rare/types"
import type { EventRef } from "@/model/starreach/nomads/contracts/events/shared/types"
import type { Arkship } from "@/model/starreach/nomads/types"

const MIN_MODULES = 3 // events/nomads_events_1.txt:16355 count_starbase_modules count >= 3
const FIX_COST = 200 // :16392
const UPGRADE_COST = 500 // :16431
const SCAVENGER_COST = 50 // :16449
const SCAVENGER_UNITY = 500 // :16453
const MEGACORP_TRADE = 150 // :16468
const RECYCLING_DAYS = 720 // :16415
const RECYCLING_COST = -0.2 // common/static_modifiers/25_static_modifiers_nomads.txt:546-549 module_recycling starbase_modules_cost_mult
const RECYCLING_SPEED = 1 // :547 starbase_module_build_speed_mult
const SCAVENGERS = ["scavengers", "corporate-scavengers"] // :16390, :16444 civic_scavengers, civic_corporate_scavengers

function breakable({ state, empire }: RareRef): Arkship[] {
	return state.actors.nomads.arkships.filter((arkship) => arkship.empire === empire && arkship.modules.length >= MIN_MODULES)
}

function eligible({ state, empire }: RareRef): boolean {
	return breakable({ state, empire }).length > 0
}

function scavenger({ state, empire }: RareRef): boolean {
	return state.governments[empire]!.civics.some((civic) => SCAVENGERS.includes(civic))
}

function run({ state, contract, arkship: carrier }: EventRef): void {
	const empire = carrier.empire
	const target = NOMAD_EVENT_SHARED.pick({ state, rows: breakable({ state, empire }) })!
	const megacorp = state.empireTypes[empire]!.kind === "megacorp"
	const scavengers = scavenger({ state, empire })
	const stock = state.stockpiles[empire]!.resources
	NOMAD_EVENT_SHARED.choose({
		state,
		options: [
			{ available: !scavengers && NOMAD_EVENT_SHARED.holds({ state, empire, resource: "alloys", amount: FIX_COST }), run: () => NOMAD_EVENT_SHARED.spend({ state, empire, resource: "alloys", amount: FIX_COST }) },
			{
				available: true,
				run: () => {
					target.modules = []
					NOMAD_EVENT_SHARED.timed({ state, empire, key: "starbase-module-cost", value: RECYCLING_COST, days: RECYCLING_DAYS })
					NOMAD_EVENT_SHARED.timed({ state, empire, key: "starbase-module-speed", value: RECYCLING_SPEED, days: RECYCLING_DAYS })
				},
			},
			{
				available: NOMAD_EVENT_SHARED.holds({ state, empire, resource: "alloys", amount: UPGRADE_COST }),
				run: () => {
					NOMAD_EVENT_SHARED.spend({ state, empire, resource: "alloys", amount: UPGRADE_COST })
					target.compact += 1
				},
			},
			{
				available: scavengers && NOMAD_EVENT_SHARED.holds({ state, empire, resource: "alloys", amount: SCAVENGER_COST }),
				run: () => {
					NOMAD_EVENT_SHARED.spend({ state, empire, resource: "alloys", amount: SCAVENGER_COST })
					stock.unity += SCAVENGER_UNITY
				},
			},
			{ available: !megacorp, run: () => OPINION.add({ state, holder: contract.issuer, target: empire, modifier: "abused-contract" }) },
			{
				available: megacorp,
				run: () => {
					stock.trade += MEGACORP_TRADE
					OPINION.add({ state, holder: contract.issuer, target: empire, modifier: "abused-contract-2" })
				},
			},
		],
	})
}

export const NOMAD_RARE_EVENTS = { eligible, run }
