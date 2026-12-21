import type { Arkship } from "@/model/starreach/nomads/types"
import type { GameState } from "@/model/starreach/state/types"

export type HarvestPick = { system: number; body: number; weight: number }

export type PickParams = { state: GameState; arkship: Arkship }

export type WeightParams = { state: GameState; arkship: Arkship; body: number; jumps: number }

export type TargetOfParams = { state: GameState; empire: number; body: number }
