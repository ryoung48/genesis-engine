import { CELLS } from "@/model/starreach/panels/cells"
import type { ChartData, MonthlyParams, YearlyParams } from "@/ui/starreach/charts/types"
import { FORMAT } from "@/ui/starreach/format"

const DAYS_PER_MONTH = 30

function yearly({ map, series }: YearlyParams): ChartData {
	const labels = Array.from({ length: series.years }, (_, index) => String(series.firstYear + index))
	const lines = series.ids.map((empire, column) => ({
		label: FORMAT.empireName({ map, empire }),
		color: FORMAT.empireColor({ map, empire }),
		values: Array.from({ length: series.years }, (_, year) => series.samples[year * series.empires + column]!),
	}))
	return { labels, series: lines }
}

function monthly({ map, series, resource }: MonthlyParams): ChartData {
	const rows = series.width === 0 ? 0 : series.samples.length / series.width
	const column = series.resources.indexOf(resource as (typeof series.resources)[number])
	const labels = Array.from({ length: rows }, (_, index) => FORMAT.day(series.firstDay + index * DAYS_PER_MONTH))
	const stock = Array.from({ length: rows }, (_, index) => series.samples[index * series.width + column]!)
	const net = Array.from({ length: rows }, (_, index) => series.samples[index * series.width + series.resources.length + column]!)
	const color = FORMAT.empireColor({ map, empire: series.empire })
	return {
		labels,
		series: [
			{ label: `${CELLS.resource(resource)} stock`, color, values: stock },
			{ label: `${CELLS.resource(resource)} net`, color: "#94a3b8", values: net },
		],
	}
}

export const CHARTS = { yearly, monthly, DAYS_PER_MONTH }
