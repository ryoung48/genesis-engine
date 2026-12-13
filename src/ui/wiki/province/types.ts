import type { StatEntry } from "@/ui/components/composites/EditableStatValue"
import type { WeatherSummaryProps } from "@/ui/genesis/shared/weather-display/types"

export interface ProvinceWikiNation {
	id: number
	name: string
	color: string | null
}

export interface ProvinceEconomyMarket {
	name: string
	color: string
	title: string
	onClick: () => void
}

export interface ProvinceEconomyGood {
	key: string
	name: string
	color: string
	price: string
	title: string
}

export interface ProvinceEconomyMeter {
	label: string
	percent: number
}

export interface ProvinceEconomyFlow {
	label: string
	goods: ProvinceEconomyGood[]
}

export interface ProvinceEconomyData {
	settlement: string
	market: ProvinceEconomyMarket
	stats: StatEntry[]
	needsMet: ProvinceEconomyMeter | null
	needs: ProvinceEconomyMeter[]
	flows: ProvinceEconomyFlow[]
}

export interface ProvinceWikiData {
	province: number
	title: string
	planetTitle: string
	sourceId: number | null
	stats: StatEntry[]
	societyStats: StatEntry[]
	owner: ProvinceWikiNation | null
	controller: ProvinceWikiNation | null
	societyAvailable: boolean
	onBack: () => void
	onFocus: () => void
	onSelectNation: (id: number) => void
	economy: ProvinceEconomyData | null
}

export interface ProvinceWikiPageProps {
	province: ProvinceWikiData
	weather: WeatherSummaryProps
}

export interface ProvinceEconomySectionProps {
	economy: ProvinceEconomyData
}
