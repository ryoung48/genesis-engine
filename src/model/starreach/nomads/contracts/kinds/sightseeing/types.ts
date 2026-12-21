import type { GameState } from "@/model/starreach/state/types"

export type SightColonyRef = { state: GameState; colony: number }

export type SightIssuerRef = { state: GameState; issuer: number }

export type SightSystemRef = SightIssuerRef & { system: number }
