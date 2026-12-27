import type { SettlementIconPart } from "@/ui/genesis/renderer/settlement-icons/types"

export type Parts = readonly SettlementIconPart[]

export interface Architecture {
	town: Parts
	capital: Parts
	wall: Parts
}
