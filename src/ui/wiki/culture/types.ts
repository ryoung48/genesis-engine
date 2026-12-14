import type { WikiDirectoryChip, WikiHelpTerm } from "@/ui/wiki/shared/types"

export interface CultureWikiData {
	name: string
	color: string
	heritageName: string
	language: CultureLanguage
	ethos: WikiHelpTerm[]
	traditions: WikiHelpTerm[]
	siblings: WikiDirectoryChip[]
	onBack: () => void
	planetTitle: string
}

export interface CultureLanguage {
	name: string
	color: string
	adopted: boolean
}

export interface CultureWikiPageProps {
	culture: CultureWikiData
}
