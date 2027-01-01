import type { SprawlGround } from "@/ui/genesis/renderer/settlement-sprawl/ground/types"
import type { WaymarkTheme } from "@/ui/genesis/renderer/settlement-sprawl/waymarks/types"

/** What is looked for in the land itself; inns follow the roads, and camps the borders. */
export type LandTheme = Exclude<WaymarkTheme, "inn" | "camp" | "felled">

export interface ProspectorParams {
	ground: SprawlGround
	/** Regions that a road runs through. */
	roadside: ReadonlySet<number>
	isMarch: (region: number) => boolean
}

interface Prospect {
	region: number
	/** People in the nearest town. */
	population: number
}

/** How well a region suits each theme, from 0 for not at all up to 1. */
export type Prospector = Record<LandTheme, (prospect: Prospect) => number>

export interface OreParams {
	region: number
	ores: readonly number[]
}
