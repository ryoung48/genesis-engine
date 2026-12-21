import type { GameState } from "@/model/starreach/state/types"

export type StartRef = { state: GameState; empire: number; system: number }

export type SectionParams = StartRef & { slot: number }

export type FlagBodyParams = { state: GameState; system: number; flag: string }
