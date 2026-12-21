import type { Arkship, Contract } from "@/model/starreach/nomads/types"
import type { GameState } from "@/model/starreach/state/types"

export type EventRef = { state: GameState; contract: Contract; arkship: Arkship }

export type PickParams<Row> = { state: GameState; rows: Row[] }

export type OptionRow = { available: boolean; run: () => void }

export type ChooseParams = { state: GameState; options: OptionRow[] }

export type OpinionParams = EventRef & { kind: "positive" | "negative" | "returned-find" }

export type TimedParams = { state: GameState; empire: number; key: string; value: number; days: number }

export type StrangersParams = Pick<EventRef, "state" | "arkship">

export type AffordParams = { state: GameState; empire: number; resource: "alloys" | "trade" | "consumer-goods"; amount: number }

export type IncomeTierParams = Pick<EventRef, "state" | "arkship"> & { resource: string; tier: "tier1research" | "tier2research" | "tier1unity" | "tier1material" | "tier2material" }

export type DelayParams = { state: GameState; days: number; random: number }
