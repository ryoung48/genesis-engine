import type { CommandLogEntry, GameState } from "@/model/starreach/state/types"

export type RecordParams = {
	state: GameState
	entry: CommandLogEntry
}
