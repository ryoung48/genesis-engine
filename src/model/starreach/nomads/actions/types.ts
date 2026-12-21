import type { Arkship } from "@/model/starreach/nomads/types"
import type { GameState } from "@/model/starreach/state/types"

export type ExodusParams = { state: GameState; arkship: Arkship; system: number }

export type SystemEffectParams = { state: GameState; arkship: Arkship; system: number }

export type ActionRef = { state: GameState; arkship: Arkship }

export type DistanceParams = { state: GameState; from: number; to: number }
