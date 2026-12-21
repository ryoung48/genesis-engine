import type { Subject } from "@/model/starreach/diplomacy/subjects/types"
import type { GameState } from "@/model/starreach/state/types"

export type AddRef = {
	state: GameState
	record: Subject
}
