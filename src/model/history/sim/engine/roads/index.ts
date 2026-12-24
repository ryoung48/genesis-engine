import type {
	AdvanceRoadsParams,
	InitRoadsParams,
	RecordRoadsParams,
} from "@/model/history/sim/engine/roads/types"
import { STATE } from "@/model/history/sim/engine/state"
import { ROUTES } from "@/model/society/infrastructure/trade/routing/network"
import { ROUTE_TUNING } from "@/model/society/infrastructure/trade/routing/route-tuning"
import { TRANSPORT } from "@/model/society/infrastructure/transport"

function record({ state, batch }: RecordRoadsParams): void {
	state.roadsLastBatchTime = state.time
	if (batch.added.length || batch.released.length)
		state.pendingJournal.roads = {
			added: TRANSPORT.packRoutes(batch.added),
			released: TRANSPORT.packRoutes(batch.released),
		}
}
function build({ state }: AdvanceRoadsParams): void {
	if (!state.roads) return
	record({
		state,
		batch: ROUTES.advance({
			state: state.roads,
			urbanPopulation: state.popUrbanCurrent,
			techLevel: state.techLevelCurrent,
		}),
	})
}
function init({ state, world, inputs, start }: InitRoadsParams): void {
	if (start) {
		state.roads = ROUTES.resume({ start, world, inputs })
		record({ state, batch: start.batch })
		return
	}
	state.roads = ROUTES.createState({ world, inputs })
	build({ state })
}
function advance({ state }: AdvanceRoadsParams): void {
	if (
		state.roads &&
		state.time - state.roadsLastBatchTime >=
			ROUTE_TUNING.batchIntervalYears * STATE.yearMs
	)
		build({ state })
}
export const ROADS = { init, advance }
