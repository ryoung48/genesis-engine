import type { GovernmentItem, PanelView } from "@/model/starreach/panels/types"
import type { MapSnapshot } from "@/model/starreach/worker-protocol/types"
import type { ExplainSource, Observer } from "@/ui/starreach/types"

export type ReportIconProps = { path: string; color: string }
export type GovernmentItemsProps = {
	items: GovernmentItem[]
	// [JUSTIFICATION] Only chips inside a hover card open their tooltips beside that card; standalone chips open under the chip.
	beside?: import("react").RefObject<HTMLElement | null>
}
export type SourceEffect = {
	key: string
	value: number
	// [JUSTIFICATION] Only alternate civic definitions carry a trigger.
	condition?: string
}
export type Effect = { text: string; sign: number }
export type Trait = {
	name: string
	effects: Effect[]
	tone: "Benefit" | "Drawback" | "Mixed" | "Blocker" | "Other" | "Deposit"
}
export type LeaderNameProps = { leader: import("@/model/starreach/panels/types").LeaderInfo }

export type ReportProps = {
	view: PanelView
	source: ExplainSource
	map: MapSnapshot
	observer: Observer
}

export type Technology = import("@/model/starreach/tables/types").Tech | import("@/model/starreach/tables/types").Repeatable
export type ResearchTreeProps = { snapshot: import("@/model/starreach/panels/types").ResearchSnapshot }
export type TechnologyNode = {
	id: string
	name: string
	area: import("@/model/starreach/tables/types").TechArea
	tier: number
	category: string
	path: string
	requires: string[]
	next: string[]
	flags: string[]
	effects: string[]
	unlocks: string[]
	known: boolean
	active: boolean
	status: string
	cost: string
	progress: string
	gate: string
}
export type TechnologyButtonProps = {
	node: TechnologyNode
	selected: boolean
	onSelect: (id: string) => void
}
