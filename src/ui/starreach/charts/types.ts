import type { Series } from "@/model/starreach/history/types"
import type { MonthlySeries } from "@/model/starreach/history/monthly/types"
import type { MapSnapshot } from "@/model/starreach/worker-protocol/types"
import type { ChartSeries } from "@/ui/bench/types"

export type ChartData = {
	labels: string[]
	series: ChartSeries[]
}

export type YearlyParams = {
	map: MapSnapshot
	series: Series
}

export type MonthlyParams = {
	map: MapSnapshot
	series: MonthlySeries
	resource: string
}
