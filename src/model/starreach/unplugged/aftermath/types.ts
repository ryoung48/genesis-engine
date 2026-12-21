import type { SharedRng } from "@/model/shared/random/rng"
import type { AftermathEthic, AftermathEvent, AftermathOption } from "@/model/starreach/tables/types"
import type { EmpireRef } from "@/model/starreach/unplugged/types"

export type EventRef = EmpireRef & {
	event: AftermathEvent
}

export type OptionRef = EventRef & {
	option: AftermathOption
	rng: SharedRng
}

export type EthicRef = EmpireRef & {
	step: AftermathEthic
	rng: SharedRng
}

export type KillRef = EmpireRef & {
	rng: SharedRng
}

export type AvailableRef = EmpireRef & Pick<OptionRef, "option">
