import type { WeaponGroup } from "@/model/starreach/designs/stats/types"
import type { GameState } from "@/model/starreach/state/types"
import type { Project } from "@/model/starreach/territory/projects/types"

export type Outpost = {
	empire: number
	system: number
	hp: number
	armor: number
	weapons: WeaponGroup[]
}

export type BuildOutpostCommand = {
	kind: "build-outpost"
	empire: number
	ship: number
	system: number
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type OutpostParams = {
	state: GameState
	command: BuildOutpostCommand
}

export type BorderParams = {
	state: GameState
	empire: number
	system: number
}

export type FrontierParams = {
	state: GameState
	empire: number
}

export type CompleteParams = {
	state: GameState
	project: Project
}


export type ClaimParams = {
	state: GameState
	empire: number
	system: number
}
