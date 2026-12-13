import type {
	Affordability,
	Consumers,
} from "@/model/society/economy/demand/types"
import type {
	EconomyInput,
	Slots,
} from "@/model/society/economy/production/types"
import type { Distances, RouteLog } from "@/model/society/economy/routing/types"

export interface PassParams {
	input: EconomyInput
	distances: Distances
	consumers: Consumers
	needUnits: Float64Array
	slots: Slots
}

export interface PassResult {
	slots: Slots
	made: Float64Array
	production: Float64Array
	ingredientDemand: Float64Array
	used: Float64Array
	inputFill: Float64Array
	imports: Float64Array
	exports: Float64Array
	log: RouteLog
	assigned: Float64Array
	needDemand: Float64Array
	needFill: Float64Array
	affordability: Affordability
	income: Float64Array
	price: Float64Array
	demand: Float64Array
	unmet: Float64Array
	unsold: Float64Array
	headroomValue: number
}
