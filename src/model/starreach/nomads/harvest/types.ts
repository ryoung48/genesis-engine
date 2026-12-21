import type { Arkship } from "@/model/starreach/nomads/types"
import type { GameState } from "@/model/starreach/state/types"

export type BodyRef = { state: GameState; body: number }

export type TargetParams = { state: GameState; system: number }

export type RewardParams = { state: GameState; arkship: Arkship; body: number }

export type Reward = Record<string, number>

export type SizeParams = { size: number; scaling: number }
