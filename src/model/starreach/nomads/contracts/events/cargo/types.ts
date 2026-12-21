import type { CargoEventId } from "@/model/starreach/nomads/contracts/events/types"
import type { EventRef } from "@/model/starreach/nomads/contracts/events/shared/types"
import type { GameState } from "@/model/starreach/state/types"

export type CargoRef = { state: GameState; empire: number; issuer: number }

export type CargoTable = Record<CargoEventId, (params: CargoRef) => void>

export type CargoEligibleParams = Pick<EventRef, "state" | "arkship">

export type IncomeRef = CargoRef & { resource: string; tier: "tier1research" | "tier2research" | "tier1unity" | "tier2material" }

export type StockRef = { state: GameState; empire: number; resource: string; amount: number }
