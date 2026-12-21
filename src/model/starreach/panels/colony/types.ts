import type { Colony, PopGroup, ZoneSlot } from "@/model/starreach/colonies/types"
import type { ResourceStock } from "@/model/starreach/economy/types"
import type { ExplainKey } from "@/model/starreach/explain/types"
import type { PanelSection } from "@/model/starreach/panels/types"
import type { GameState } from "@/model/starreach/state/types"

export type ColonySectionParams = {
	state: GameState
	colony: Colony
}

export type ColonyKeyParams = {
	colony: Colony
	key: ExplainKey
}

export type ExplainedParams = ColonyKeyParams & {
	text: string
}

export type MonthlyParams = ColonySectionParams & {
	key: ExplainKey
}

export type TabbedParams = {
	section: PanelSection
	tab: string
}

export type ZoneCardParams = ColonySectionParams & {
	slot: ZoneSlot
}

export type AmountsParams = {
	flows: ResourceStock
	sign: number
}

export type SharesParams = {
	colony: Colony
	heading: string
	keyOf: (group: PopGroup) => string
}
