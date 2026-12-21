import type { Arkship, Contract, ContractKind } from "@/model/starreach/nomads/types"
import type { GameState } from "@/model/starreach/state/types"

export type PayParams = {
	state: GameState
	contract: Contract
	trade: number
	resource: string
	amount: number
	size: "small" | "regular" | "large"
}

export type BumpParams = { state: GameState; kind: string; key: "issued" | "done" | "lapsed" }

export type KindParams = { state: GameState; issuer: number; kind: ContractKind }

export type FlagParams = { state: GameState; system: number; flag: string }

export type IssuerParams = { state: GameState; issuer: number }

export type OperatorParams = { state: GameState; contract: Contract }

export type IncomeParams = { state: GameState; empire: number; resource: string; mult: number; floor: number; cap: number }

export type CarrierParams = { state: GameState; contract: Contract }

export type CarrierResult = Arkship | undefined

export type WeightedParams<Row> = { state: GameState; rows: Row[] }
