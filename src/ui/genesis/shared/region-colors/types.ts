import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type { ColorMode } from "@/ui/genesis/shared/colors"
import type { DataVariant } from "@/ui/genesis/shared/data-variant"
import type { DepositsView } from "@/ui/genesis/shared/deposits-view/types"
import type { SocietyMapMode } from "@/ui/genesis/shared/map-modes"
import type { TradeGoodsView } from "@/ui/genesis/shared/trade-goods-view/types"

export interface RegionColorsInput {
	world: SerializedGenesisWorld
	colorMode: ColorMode
	populationMode: SocietyMapMode
	temperatureMonth: number
	rainfallMonth: number
	dtrMonth: number
	currentMonth: number
	provinceNation: Int32Array | null
	viewMode: "globe" | "map"
	religionMode: "religions" | "types"
	depositsView: DepositsView
	tradeGoodsView: TradeGoodsView
	year: number
}

export interface HeadcountParams {
	world: SerializedGenesisWorld
	populationMode: SocietyMapMode
	variant: DataVariant
	provinceNation: Int32Array | null
}

export interface Headcounts {
	values: Float64Array
	scale: number
}

export interface VisibleTerrainFeatureParams {
	features: NonNullable<SerializedGenesisWorld["terrainFeatures"]>
	region: number
}
