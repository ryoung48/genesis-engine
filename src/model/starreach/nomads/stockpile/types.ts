import type { Arkship, Waystation } from "@/model/starreach/nomads/types"
import type { GameState } from "@/model/starreach/state/types"

export type StationRef = { state: GameState; station: Waystation }

export type CapacityParams = StationRef & { resource: string }

export type CollectParams = { state: GameState; arkship: Arkship }

export type LocalParams = { state: GameState; arkship: Arkship }
