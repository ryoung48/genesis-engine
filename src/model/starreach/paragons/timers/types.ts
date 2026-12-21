import type { GameState } from "@/model/starreach/state/types"

export type DelayRow = { days: number; random: number }

export type ScheduleParams = { state: GameState; empire: number; event: string; delay: DelayRow }

export type DueParams = { state: GameState }
