import type { StateRef } from "@/model/starreach/actors/enclaves/types"
import type { EnclaveSystemRow } from "@/model/starreach/tables/types"

export type StarParams = {
	row: EnclaveSystemRow
}

export type PickParams = StateRef &
	StarParams & {
		taken: readonly number[]
	}

export type StationParams = StateRef & {
	empire: number
	system: number
}
