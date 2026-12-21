import type { GameState } from "@/model/starreach/state/types"

export type WarEndParams = { state: GameState; loser: number; winner: number }

export type SubjectParams = { state: GameState; subject: number; overlord: number }

export type EmpireParams = { state: GameState; empire: number }
