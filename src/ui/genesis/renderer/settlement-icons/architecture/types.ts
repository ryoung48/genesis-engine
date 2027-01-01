import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

export interface IconPart {
	path: string
	fill: "paper" | "roof" | "door" | "none"
}

export type Parts = readonly IconPart[]

export interface Architecture {
	town: Parts
	capital: Parts
	/** [JUSTIFICATION]: styles without a wall of their own share the plain stone one. */
	wall?: Parts
}

export type HarshStyle = Extract<
	SettlementStyle,
	"pueblo" | "rockcut" | "towerhouse" | "andean" | "arctic"
>
