import type { Arkship, Waystation } from "@/model/starreach/nomads/types"
import type { GameState } from "@/model/starreach/state/types"

export type SlotsParams = { arkship: Arkship }

export type TechParams = { state: GameState; empire: number; techs: string[] }

export type StationLevelParams = { station: Waystation }

export type DistrictsParams = { state: GameState; body: number; delta: number }

export type FloorParams = { state: GameState; empire: number }

export type SpendParams = { state: GameState; empire: number; cost: Record<string, number> }

export type QuoteParams = { kind: "module" | "spinal" | "building" | "station-module" | "level" | "arkship"; target: string; arkship?: Arkship } // [JUSTIFICATION] arkship is only read for the level quote, the other kinds are priced by id
