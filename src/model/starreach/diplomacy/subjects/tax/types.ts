import type { Subject } from "@/model/starreach/diplomacy/subjects/types"
import type { GameState } from "@/model/starreach/state/types"

export type TransferRef = {
	state: GameState
	record: Subject
	resource: string
	share: number
}
