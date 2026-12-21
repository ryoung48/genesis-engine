import type { Waystation } from "@/model/starreach/nomads/types"
import type { GameState } from "@/model/starreach/state/types"

export type StationRef = { state: GameState; station: Waystation }

export type StationShot = { station: Waystation; empire: number }

export type CreateParams = { state: GameState; empire: number; system: number; modules: string[] }

export type ResolveParams = { state: GameState; shots: StationShot[] }

export type RaiderParams = { state: GameState; shooter: number; owner: number }

export type MaxLayers = { armor: number; hull: number }
