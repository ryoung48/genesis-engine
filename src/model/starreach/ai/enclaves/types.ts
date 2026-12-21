import type { EnclaveAiFactor, EnclaveOfferRow, EnclaveType } from "@/model/starreach/tables/types"
import type { Fleet } from "@/model/starreach/fleets/types"
import type { GameState } from "@/model/starreach/state/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type EnclaveParams = EmpireParams & {
	enclave: number
}

export type HireOption = {
	enclave: number
	fleet: Fleet
	appeal: number
}

export type AppealParams = EnclaveParams & {
	fleet: Fleet
	jumps: Int32Array
}

export type ChanceParams = EmpireParams

export type TypeParams = EmpireParams & {
	type: EnclaveType
}


export type TradeParams = EmpireParams & {
	row: EnclaveOfferRow
}

export type FactorParams = EmpireParams & {
	factor: EnclaveAiFactor
}
