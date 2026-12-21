import type { Starbase } from "@/model/starreach/starbases/types"
import type { GameState } from "@/model/starreach/state/types"

export type Ring = Starbase & {
	body: number
	jobs: Record<string, number>
}

export type UpgradeRingCommand = {
	kind: "upgrade-ring"
	empire: number
	body: number
}

export type BuildRingModuleCommand = {
	kind: "build-ring-module"
	empire: number
	body: number
	module: string
}

export type BuildRingBuildingCommand = {
	kind: "build-ring-building"
	empire: number
	body: number
	building: string
}

export type RingCommand = UpgradeRingCommand | BuildRingModuleCommand | BuildRingBuildingCommand

export type RingParams = {
	state: GameState
	command: RingCommand
}

export type RingRef = {
	state: GameState
	ring: Ring
}

export type TranslateParams = {
	command: RingCommand
	ring: Ring
}

export type ColonyRingParams = TranslateParams & {
	state: GameState
}
