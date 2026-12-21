import type { GameState } from "@/model/starreach/state/types"
import type { EnclaveType } from "@/model/starreach/tables/types"

export type Deal = {
	empire: number
	enclave: number
	offer: string
	until: number
}

export type ContractShip = {
	ship: number
	design: number
}

export type Contract = {
	id: number
	enclave: number
	renter: number
	until: number
	power: number
	ships: ContractShip[]
}

export type Founded = {
	enclave: number
	founder: number
	day: number
}

export type EnclavesState = {
	deals: Deal[]
	contracts: Contract[]
	nextContract: number
	founded: Founded[]
}

export type EnclaveDeal = { kind: "offer"; offer: string } | { kind: "hire"; fleet: number } | { kind: "extend"; contract: number } | { kind: "found"; fleet: number }

export type EnclaveDealCommand = {
	kind: "enclave-deal"
	empire: number
	enclave: number
	deal: EnclaveDeal
}

export type EnclaveRejection =
	| "invalid-empire"
	| "unknown-enclave"
	| "no-contact"
	| "unknown-offer"
	| "wrong-enclave"
	| "offer-active"
	| "low-trust"
	| "unaffordable"
	| "unknown-fleet"
	| "fleet-hired"
	| "unknown-contract"
	| "not-renter"
	| "too-early"
	| "not-eligible"
	| "no-capacity"

export type EnclaveResult = { accepted: true } | { accepted: false; reason: EnclaveRejection }

export type EnclaveParams = {
	state: GameState
	command: EnclaveDealCommand
}

export type StateRef = {
	state: GameState
}

export type EmpireRef = StateRef & {
	empire: number
}

export type EnclaveRef = StateRef & {
	enclave: number
}

export type DealParams = StateRef & {
	empire: number
	enclave: number
	type: EnclaveType
	deal: Exclude<EnclaveDeal, { kind: "found" }>
}
