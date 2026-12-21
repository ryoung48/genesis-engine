import type { ResourceId } from "@/model/starreach/economy/types"
import type { MonthlyRecordParams, MonthlySeries, MonthlyStore } from "@/model/starreach/history/monthly/types"

const MONTHLY_MAX = 600
const TOP_BAR_RESOURCES: readonly ResourceId[] = ["energy", "minerals", "food", "consumer-goods", "alloys", "unity", "influence", "trade"]
const WIDTH = TOP_BAR_RESOURCES.length * 2

function empty(): MonthlyStore {
	return { empire: -1, firstDay: 0, rows: [] }
}

function record({ store, state, empire }: MonthlyRecordParams): void {
	if (store.empire !== empire) {
		store.empire = empire
		store.firstDay = state.day
		store.rows = []
	}
	const stock = state.stockpiles[empire]!
	store.rows.push([...TOP_BAR_RESOURCES.map((resource) => stock.resources[resource]), ...TOP_BAR_RESOURCES.map((resource) => stock.net[resource])])
	if (store.rows.length > MONTHLY_MAX) {
		store.rows.shift()
		store.firstDay += 30
	}
}

function series({ store }: { store: MonthlyStore }): MonthlySeries {
	const samples = new Float64Array(store.rows.length * WIDTH)
	store.rows.forEach((row, index) => samples.set(row, index * WIDTH))
	return { empire: store.empire, firstDay: store.firstDay, width: WIDTH, resources: TOP_BAR_RESOURCES, samples }
}

export const HISTORY_MONTHLY = { MONTHLY_MAX, TOP_BAR_RESOURCES, empty, record, series }
