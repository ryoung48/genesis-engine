import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type { HoverInfo } from "@/ui/genesis/hover/hover"
import type { ColorMode } from "@/ui/genesis/shared/colors"
import type { ManufacturesView } from "@/ui/genesis/shared/manufactures-view/types"

export interface MarketHoverParams {
	world: SerializedGenesisWorld | null
	hoverProvince: number | null
	getProvinceName: (province: number) => string
}

export interface GetHoverRainfallSeriesFromArraysParams {
	hoverInfo: HoverInfo | null
	world: SerializedGenesisWorld | null
	rainfallMonth: number
	annual: Float32Array | undefined
	monthly: Float32Array | undefined
}

export interface GetHoverDtrSeriesParams {
	hoverInfo: HoverInfo | null
	world: SerializedGenesisWorld | null
	dtrMonth: number
	annual: Float32Array | undefined
	monthlySource: Float32Array | undefined
}

export interface GetHoverMonthlySeriesParams {
	hoverInfo: HoverInfo | null
	world: SerializedGenesisWorld | null
	month: number
	annual: Float32Array | undefined
	monthly: Float32Array | undefined
}

export interface GetHoverModeledCloudCoverParams {
	hoverInfo: HoverInfo | null
	world: SerializedGenesisWorld | null
	rainfallMonth: number
}

export interface GetHoverMiseryParams {
	hoverInfo: HoverInfo | null
	world: SerializedGenesisWorld | null
	dtrMonth: number
	windSpeedMs: number | null
	monthlyWindSpeedMs: number[] | null
	useObserved: boolean
}

export interface GetHoverClimateDisplayParams {
	colorMode: ColorMode
	hoverPastaClimate: { code: string | null; name: string } | null
	hoverKoppenClimate: { code: string | null; name: string } | null
	hoverClimateZone: string | null
	hoverRealPastaClimate?: { code: string | null; name: string } | null
	hoverRealKoppenClimate?: { code: string | null; name: string } | null
}

export interface HoverChartInput {
	hoverInfo: HoverInfo
	world: SerializedGenesisWorld | null
}

export interface ManufacturesHoverParams extends HoverChartInput {
	manufacturesView: ManufacturesView
}

export interface HoverDemographicHistory {
	cultureName: string | null
	cultureColor: string | null
	religionName: string | null
	religionColor: string | null
}
