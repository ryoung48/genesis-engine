import type { Situation } from "@/model/starreach/situations/types"
import type { GameState } from "@/model/starreach/state/types"

export type EconomyStateRef = { state: GameState }

export type EconomyRef = { state: GameState; empire: number }

export type EconomySituationRef = { state: GameState; situation: Situation }

export type StageSplit = { stage: number; low: number; high: number }
