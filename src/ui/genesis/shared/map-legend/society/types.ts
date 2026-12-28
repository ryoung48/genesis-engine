import type { WorldFrame } from "@/model/history/world-frame/types"
import type {
	LegendEntry,
	MapLegendInput,
} from "@/ui/genesis/shared/map-legend/types"

export interface SocietyLegend {
	title: string
	entries: LegendEntry[]
	others: LegendEntry[]
	note: string | null
}

export interface FramedLegendInput extends MapLegendInput {
	frame: WorldFrame
}
