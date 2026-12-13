export interface ReligionWikiChip {
	key: string
	name: string
	color: string
	dimmed: boolean
	title: string
	onClick: () => void
}

export interface ReligionWikiDoctrine {
	label: string
	value: string
	differsFromFamily: boolean
}

export interface ReligionWikiDoctrineGroup {
	title: string
	doctrines: ReligionWikiDoctrine[]
}

export interface ReligionWikiDirectoryProps {
	title: string
	entries: ReligionWikiChip[]
	emptyMessage: string
}

export interface ReligionWikiData {
	name: string
	color: string
	typeName: string
	familyName: string
	siblings: ReligionWikiChip[]
	virtues: string[]
	sins: string[]
	doctrineGroups: ReligionWikiDoctrineGroup[]
	nations: ReligionWikiChip[]
	onBack: () => void
	planetTitle: string
}

export interface ReligionWikiPageProps {
	religion: ReligionWikiData
}
