import type { StatEntry } from "@/ui/components/composites/EditableStatValue"
import type { WeatherSummaryProps } from "@/ui/genesis/shared/weather-display/types"

export interface ProvinceWikiNation {
	id: number
	name: string
	color: string | null
}

export interface ProvinceWikiLink {
	label: string
	name: string
	color: string
	title: string
	onClick: () => void
}

export interface ProvinceEconomyGood {
	key: string
	name: string
	color: string
	detail: string
	title: string
}

export interface ProvinceEconomyFlow {
	label: string
	goods: ProvinceEconomyGood[]
}

export interface ProvinceEconomyData {
	settlement: string
	market: ProvinceWikiLink | null
	stats: StatEntry[]
	flows: ProvinceEconomyFlow[]
}

export interface ProvinceWikiData {
	province: number
	title: string
	planetTitle: string
	sourceId: number | null
	stats: StatEntry[]
	societyStats: StatEntry[]
	societyLinks: ProvinceWikiLink[]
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
