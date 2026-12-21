import type { GameState } from "@/model/starreach/state/types"

export type StartParams = { state: GameState; empire: number; count: number }

export type PassSpec = { min: number; max: number; gas: boolean; owned: "free-or-mine" | "other" | "any-other" }

export type PickParams = { state: GameState; empire: number; dist: Int32Array; pass: PassSpec; rng: { random: () => number } }
