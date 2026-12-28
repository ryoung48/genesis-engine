import type { WorldFrame } from "@/model/history/world-frame/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type { ColorMode } from "@/ui/genesis/shared/colors"
import type { DepositsView } from "@/ui/genesis/shared/deposits-view/types"
import type {
	NationMapMode,
	ReligionMapMode,
	SocietyMapMode,
} from "@/ui/genesis/shared/map-modes"
import type { TradeGoodsView } from "@/ui/genesis/shared/trade-goods-view/types"
import type { UnitSystem } from "@/ui/genesis/shared/ui-format"

export type Rgb = [number, number, number]

export interface LegendEntry {
	label: string
	color: Rgb
	// [JUSTIFICATION] Only half-hour timezones and claimed land are drawn in two colours.
	stripe?: Rgb
	// [JUSTIFICATION] Only climate zones are listed under headings.
	heading?: string
}

export interface LegendScale {
	ticks: string[]
	colors: Rgb[]
}

export interface MapLegend {
	title: string
	scale: LegendScale | null
	entries: LegendEntry[]
	/** Land outside the ranking, such as uninhabited ground; never folded away. */
	others: LegendEntry[]
	note: string | null
}

export interface MapLegendOrganization {
	name: string
	entries: LegendEntry[]
}

export interface MapLegendInput {
	world: SerializedGenesisWorld
	frame: WorldFrame | null
	colorMode: ColorMode
	nationMode: NationMapMode
	societyMode: SocietyMapMode
	religionMode: ReligionMapMode
	depositsView: DepositsView
	tradeGoodsView: TradeGoodsView
	tradeFlowsShown: boolean
	cultureColors: ReadonlyMap<string, Rgb> | null
	religionColors: ReadonlyMap<string, Rgb> | null
	organization: MapLegendOrganization | null
	maxWindMs: number | null
	parchment: boolean
	month: number
	unitSystem: UnitSystem
	provinceName: (province: number) => string
}
