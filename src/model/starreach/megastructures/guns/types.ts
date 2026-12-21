import type { FireDysonGunCommand, MegaSite, MegastructureResult } from "@/model/starreach/megastructures/types"
import type { GameState } from "@/model/starreach/state/types"

export type GunParams = {
	state: GameState
	command: FireDysonGunCommand
	site: MegaSite
}

export type RangeParams = {
	state: GameState
	site: MegaSite
	system: number
}

export type GunResult = MegastructureResult

export type EmpireGunsParams = {
	state: GameState
	empire: number
}
