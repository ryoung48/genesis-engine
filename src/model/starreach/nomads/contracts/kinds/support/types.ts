import type { GameState } from "@/model/starreach/state/types"

export type SystemQuery = { state: GameState; system: number; issuer: number }

export type PlanetQuery = { state: GameState; issuer: number; system: number }
