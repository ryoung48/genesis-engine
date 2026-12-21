import type { Contract, EmpireRef, EnclaveRef, StateRef } from "@/model/starreach/actors/enclaves/types"
import type { DesignStats } from "@/model/starreach/designs/stats/types"
import type { EnclaveHullRow } from "@/model/starreach/tables/types"
import type { Fleet } from "@/model/starreach/fleets/types"

export type PairRef = EmpireRef & {
	enclave: number
}

export type PowerParams = StateRef & {
	fleet: Fleet
}

export type FleetRef = PairRef & {
	fleet: Fleet
}

export type ContractRef = StateRef & {
	empire: number
	contract: Contract
}

export type LendParams = StateRef & {
	fleet: Fleet
	renter: number
}

export type CarryParams = StateRef & {
	fleet: Fleet
	to: number
	adjust: (stats: DesignStats) => DesignStats
}

export type AdoptParams = StateRef & {
	fleet: Fleet
	enclave: number
}

export type RecallParams = StateRef & {
	contract: Contract
}

export type OpinionParams = PairRef & {
	threshold: number
}

export type TrustPriceParams = PairRef & {
	base: number
	factor: number
}

export type BuildParams = EnclaveRef & {
	share: number
}

export type Unit = {
	row: EnclaveHullRow
	design: number
	power: number
}
