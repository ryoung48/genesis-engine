import type { Fleet } from "@/model/starreach/fleets/types"
import type { EmpireRef, StateRef } from "@/model/starreach/actors/enclaves/types"

export type FleetRef = EmpireRef & {
	fleet: Fleet
}

export type FoundParams = EmpireRef & {
	fleet: Fleet
}

export type SystemParams = StateRef & {
	system: number
}
