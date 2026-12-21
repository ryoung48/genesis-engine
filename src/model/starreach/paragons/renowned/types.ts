import type { GameState } from "@/model/starreach/state/types"

export type RenownedRef = { state: GameState; empire: number }

export type RowQuery = RenownedRef & { id: string }
