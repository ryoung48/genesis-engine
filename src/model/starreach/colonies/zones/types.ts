import type { Colony, ZoneSlot } from "@/model/starreach/colonies/types"
import type { GameState } from "@/model/starreach/state/types"

export type SlotOpenParams = {
	state: GameState
	colony: Colony
	slot: ZoneSlot
}

export type FitsParams = {
	slot: ZoneSlot
	zone: string
}

export type FreeSlotsParams = {
	colony: Colony
}
