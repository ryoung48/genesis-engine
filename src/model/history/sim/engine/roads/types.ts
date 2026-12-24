import type { HistoryState } from "@/model/history/sim/engine/state/types"
import type {
	CreateRouteStateParams,
	RouteBatch,
	RouteStart,
} from "@/model/society/infrastructure/trade/routing/types"
export interface InitRoadsParams extends CreateRouteStateParams {
	state: HistoryState
	start: RouteStart | null
}
export interface AdvanceRoadsParams {
	state: HistoryState
}
export interface RecordRoadsParams {
	state: HistoryState
	batch: RouteBatch
}
