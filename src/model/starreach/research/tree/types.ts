import type { ExplainLine, ResearchArea } from "@/model/starreach/modifiers/types"

export type TierCountParams = {
	researched: readonly string[]
	tier: number
}

export type AreaTierCountParams = {
	researched: readonly string[]
	area: ResearchArea
	tier: number
}

export type TechIdParams = {
	id: string
}

export type ItemizeParams = {
	lines: ExplainLine[]
	techs: readonly string[]
	key: string
}
