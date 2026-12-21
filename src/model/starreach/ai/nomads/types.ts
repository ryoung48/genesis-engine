import type { BudgetCategory } from "@/model/starreach/ai/budget/types"
import type { NomadResult } from "@/model/starreach/nomads/types"
import type { Arkship } from "@/model/starreach/nomads/types"
import type { SharedRng } from "@/model/shared/random/rng"
import type { GameState } from "@/model/starreach/state/types"

export type ArkshipAiParams = { state: GameState; arkship: Arkship; rng: SharedRng }

export type NearestParams = { state: GameState; system: number }

export type StationAiParams = { state: GameState; empire: number; system: number }

export type FundedParams = { state: GameState; empire: number; category: BudgetCategory; cost: Record<string, number> | undefined; order: () => NomadResult }
