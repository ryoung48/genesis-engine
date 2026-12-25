import type { Shading } from "@/ui/genesis/renderer/terrain-icon-overlay/pen/types"

export type SettlementIconKind = "town" | "capital"

export interface SettlementIconPart {
	path: string
	fill: "paper" | "roof"
	shading?: Shading
}
