import type { GameState } from "@/model/starreach/state/types"

export type StartupQuery = { state: GameState; issuer: number }

export type StartupSystemQuery = StartupQuery & { system: number }

export type ColonyRef = { state: GameState; colony: number }
