import type { Chain } from "@/model/starreach/events/types"
import type { EventChainKind } from "@/model/starreach/tables/types"

export type TemplateIdParams = {
	id: string
}

export type KindParams = {
	kind: EventChainKind
}

export type ChainStepParams = {
	chain: Chain
}

export type LevelParams = {
	chain: Chain
}
