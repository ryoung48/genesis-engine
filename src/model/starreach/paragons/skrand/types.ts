import type { GameState } from "@/model/starreach/state/types"

export type SkrandRef = { state: GameState; empire: number }

export type FireParams = SkrandRef & { event: string }

export type PulseEffectParams = SkrandRef & { event: string }

export type SiteRef = { state: GameState; site: number }
