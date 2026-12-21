import type { GameState } from "@/model/starreach/state/types"

export type BombardedParams = { state: GameState; colony: number; bomber: number }

export type PairParams = { state: GameState; a: number; b: number }

export type TargetParams = { state: GameState; issuer: number }

export type BodyParams = { state: GameState; body: number }
