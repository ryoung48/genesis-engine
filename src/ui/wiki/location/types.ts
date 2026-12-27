import type { StatEntry } from "@/ui/components/composites/EditableStatValue"
import type { ProvinceWikiNation } from "@/ui/wiki/province/types"

export interface LocationFollowers {
	name: string
	color: string
	onClick: () => void
}

export interface LocationWikiData {
	title: string
	type: string
	back: { label: string; onClick: () => void }
	province: { name: string; onClick: () => void }
	owner: ProvinceWikiNation | null
	onSelectNation: (id: number) => void
	onFocus: () => void
	why: string
	population: number
	// Who is there where nobody is counted.
	keepers: string
	religions: LocationFollowers[]
	cultures: LocationFollowers[]
	land: StatEntry[]
}

export interface LocationWikiPageProps {
	location: LocationWikiData
}

export interface LocationFollowersRowProps {
	label: string
	followers: LocationFollowers[]
}
