import type { WikiDirectoryChip, WikiHelpTerm } from "@/ui/wiki/shared/types"

export interface ReligionWikiDoctrine {
	label: string
	value: string
	differsFromFamily: boolean
}

export interface ReligionWikiDoctrineGroup {
	title: string
	doctrines: ReligionWikiDoctrine[]
}

export interface ReligionWikiData {
	name: string
	color: string
	typeName: string
	familyName: string
	siblings: WikiDirectoryChip[]
	tenets: WikiHelpTerm[]
	virtues: string[]
	sins: string[]
	doctrineGroups: ReligionWikiDoctrineGroup[]
	nations: WikiDirectoryChip[]
	onBack: () => void
	planetTitle: string
}

export interface ReligionWikiPageProps {
	religion: ReligionWikiData
}
