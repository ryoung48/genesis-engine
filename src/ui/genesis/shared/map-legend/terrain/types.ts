import type { LegendEntry } from "@/ui/genesis/shared/map-legend/types"

export interface TerrainLegend {
	title: string
	entries: LegendEntry[]
	note: string | null
}

export interface LegendDraft extends Omit<TerrainLegend, "entries"> {
	entries: LegendEntry[] | null
}
