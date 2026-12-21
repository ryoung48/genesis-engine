import type { Colony } from "@/model/starreach/colonies/types"
import type { GameState } from "@/model/starreach/state/types"

export type TraitHolders = { state: GameState; colony: Colony; trait: string; strata: readonly string[] }

export type EmpireHolders = { state: GameState; empire: number; trait: string }

export type HoldsParams = { state: GameState; species: number; trait: string }
