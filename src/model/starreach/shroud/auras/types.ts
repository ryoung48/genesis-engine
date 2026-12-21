import type { GameState } from "@/model/starreach/state/types"
import type { AuraSide } from "@/model/starreach/tables/types"

export type Aura = {
	owner: number
	type: string
	intensity: number
	level: number
	born: number
	surgeUntil: number
	clashing: number[]
	winning: number[]
}

export type SurgeRecord = {
	empire: number
	type: string
	system: number
}

export type AurasState = {
	systems: Record<number, Aura>
	recent: Record<number, number>
	serenity: Record<number, number>
	due: SurgeRecord[]
	favors: Record<string, number>
	surges: number
	spread: number
	vanished: number
	spawned: number
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type SystemRef = {
	state: GameState
	system: number
}

export type OwnedSystemRef = SystemRef & {
	owner: number
}

export type AuraRef = SystemRef & {
	aura: Aura
}

export type SideRef = {
	state: GameState
	aura: Aura
	empire: number
}

export type SideResult = AuraSide

export type IntensityRef = SystemRef & {
	amount: number
}

export type ClashRef = {
	state: GameState
	attacker: number
	target: number
}

export type EffectRef = EmpireRef & {
	name: string
}

export type ColonyAuraRef = {
	state: GameState
	colony: number
}

export type FleetAuraRef = {
	state: GameState
	fleet: number
}
