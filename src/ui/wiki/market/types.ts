import type { StatEntry } from "@/ui/components/composites/EditableStatValue"
import type { WikiTableData } from "@/ui/wiki/shared/types"

export interface MarketWikiNeed {
	label: string
	percent: number
}

export interface MarketWikiData {
	title: string
	color: string
	planetTitle: string
	onBack: () => void
	stats: StatEntry[]
	needs: MarketWikiNeed[]
	exports: WikiTableData
	imports: WikiTableData
	made: WikiTableData
}

export interface MarketWikiPageProps {
	market: MarketWikiData
}
