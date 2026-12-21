import type { EnclaveType } from "@/model/starreach/tables/types"
import type { Deal, StateRef } from "@/model/starreach/actors/enclaves/types"
import type { EnclaveOfferRow } from "@/model/starreach/tables/types"

export type PairRef = StateRef & {
	empire: number
	enclave: number
}

export type EmpireRef = StateRef & {
	empire: number
}

export type OfferRef = {
	row: EnclaveOfferRow
}

export type RowRef = PairRef & OfferRef

export type DealRowRef = StateRef &
	OfferRef & {
		deal: Deal
	}

export type IdRef = {
	id: string
}

export type TypeRef = {
	type: EnclaveType
}

export type AvailableRef = PairRef & TypeRef
