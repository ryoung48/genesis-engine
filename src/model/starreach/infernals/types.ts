import type { GameState } from "@/model/starreach/state/types"

export type StateRef = { state: GameState }

export type EmpireRef = { state: GameState; empire: number }

export type RedGiantConstants = { startDays: number; findCauseInvestigation: number; reassureInvestigation: number }

export type InfernalsStageRow = { id: string; modifiers: { key: string; value: number }[] }

export type RowsParams = { ids: string[]; total: Record<string, number> }

export type RuleParams = { state: GameState; empire: number; name: string }

export type StoryEventRef = { state: GameState; empire: number; event: string }
