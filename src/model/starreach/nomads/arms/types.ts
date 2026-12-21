import type { Arkship } from "@/model/starreach/nomads/types"
import type { GameState } from "@/model/starreach/state/types"

export type ArkshipStateRef = { state: GameState; arkship: Arkship }

export type MendParams = { state: GameState; arkship: Arkship; fraction: number }

export type StrikeParams = { arkship: Arkship; amount: number }

export type ComponentParams = { state: GameState; arkship: Arkship; kind: "armor" | "shield" }
