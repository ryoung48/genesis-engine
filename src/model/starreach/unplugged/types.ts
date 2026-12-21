import type { GameState } from "@/model/starreach/state/types"

export type StateRef = {
	state: GameState
}

export type EmpireRef = StateRef & {
	empire: number
}

export type LegacyEntry = {
	system: number
	rings: number[]
	unique: boolean
	core: boolean
}

export type LegacyTargets = {
	maker: number
	taken: number
	creators: number
}

export type HomeWorld = {
	empire: number
	body: number
}

export type CivilWar = {
	empire: number
	fleet: number
	won: boolean
}

export type AftermathEvent = {
	empire: number
	event: string
	day: number
}

export type UnpluggedState = {
	civilWar: CivilWar[]
	aftermath: AftermathEvent[]
	created: boolean
	core: number
	coreBody: number
	region: LegacyEntry[]
	tombs: number[]
	carriers: number[]
	targets: LegacyTargets
	homeworlds: HomeWorld[]
}
