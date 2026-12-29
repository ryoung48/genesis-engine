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
	name: string
	color: string
	detail: string
	title: string
}

export interface ProvinceEconomyData {
	settlement: string
	market: ProvinceWikiLink | null
	goods: ProvinceEconomyGood[]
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
	// Null where there is no local terrain, as on imported Earth
	onOpenTerrain: (() => void) | null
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
