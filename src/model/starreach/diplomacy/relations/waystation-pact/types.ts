import type { GameState } from "@/model/starreach/state/types"

export type PactPairRef = { state: GameState; actor: number; recipient: number }

export type EmpireRef = { state: GameState; empire: number }

export type NeighboringRef = { state: GameState; holder: number; neighbor: number }

export type OpinionRef = { state: GameState; holder: number; target: number }
