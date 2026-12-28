import { isColoredTerrainMode } from "@/ui/genesis/shared/colors"
import { getBaseMapMode } from "@/ui/genesis/shared/data-variant"
import { LEGEND_SCALES } from "@/ui/genesis/shared/map-legend/scales"
import { SCREEN_COLOR } from "@/ui/genesis/shared/map-legend/screen-color"
import { LEGEND_SOCIETY } from "@/ui/genesis/shared/map-legend/society"
import { LEGEND_TERRAIN } from "@/ui/genesis/shared/map-legend/terrain"
import type {
	LegendEntry,
	MapLegend,
	MapLegendInput,
	Rgb,
} from "@/ui/genesis/shared/map-legend/types"
import { TRADE_FLOWS } from "@/ui/genesis/shared/trade-flows"

const LAND_KM = Float32Array.of(1)

function muted(color: Rgb): Rgb {
	const [r, g, b] = TRADE_FLOWS.mute({
		rgb: Float32Array.from(color),
		elevationKm: LAND_KM,
	})
	return [r, g, b]
}

function underTradeFlows(entries: LegendEntry[]): LegendEntry[] {
	return entries.map((entry) => ({ ...entry, color: muted(entry.color) }))
}

function describe(input: MapLegendInput): MapLegend | null {
	const { colorMode, organization, tradeFlowsShown } = input
	if (organization)
		return {
			title: organization.name,
			scale: null,
			entries: organization.entries,
			others: [],
			note: null,
		}
	const political = colorMode === "nations"
	const societal = political || getBaseMapMode(colorMode) === "population"
	const scaled = political
		? null
		: societal
			? LEGEND_SCALES.society(input)
			: LEGEND_SCALES.environment(input)
	const society = societal ? LEGEND_SOCIETY.build(input) : null
	const terrain =
		societal || (scaled && colorMode === "deposits")
			? null
			: LEGEND_TERRAIN.build(input)
	const listed = society ?? terrain
	if (!scaled && !listed) return null
	const entries = listed?.entries ?? []
	const others = society?.others ?? []
	return {
		title: scaled?.title ?? listed?.title ?? "",
		scale: scaled?.scale ?? null,
		entries: tradeFlowsShown ? underTradeFlows(entries) : entries,
		others: tradeFlowsShown ? underTradeFlows(others) : others,
		note: listed?.note ?? null,
	}
}

function build(input: MapLegendInput): MapLegend | null {
	const legend = describe(input)
	if (!legend) return null
	const { colorMode, organization, parchment } = input
	if (parchment && !organization && isColoredTerrainMode(colorMode))
		return {
			...SCREEN_COLOR.apply({ legend, parchment: false }),
			note: "Parchment hides these colors.",
		}
	return SCREEN_COLOR.apply({ legend, parchment })
}

export const MAP_LEGEND = { build }
