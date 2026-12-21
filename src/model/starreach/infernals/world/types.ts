import type { GameState } from "@/model/starreach/state/types"

export type EmpireRef = { state: GameState; empire: number }

export type SystemRef = { state: GameState; system: number }

export type RuleParams = { state: GameState; empire: number; name: string }

export type ColonyModifierParams = { state: GameState; system: number; sign: string; id: string }

export type SpawnPlanetParams = { state: GameState; system: number; spec: string[] }

export type FlagRemovalParams = { state: GameState; system: number; flag: string }
