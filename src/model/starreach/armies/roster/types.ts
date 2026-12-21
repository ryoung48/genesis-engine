import type { Army, ArmyPlace } from "@/model/starreach/armies/types"
import type { ModifierSet } from "@/model/starreach/modifiers/types"
import type { GameState } from "@/model/starreach/state/types"
import type { ArmyKind, ArmyPopSource } from "@/model/starreach/tables/types"

export type KindParams = {
	kind: ArmyKind
}

export type KindModsParams = KindParams & {
	mods: ModifierSet
}

export type CreateArmyParams = {
	state: GameState
	empire: number
	kind: ArmyKind
	place: ArmyPlace
	colony: number
	ship: number
	landingLeft: number
	mods: ModifierSet
}

export type DestroyParams = {
	state: GameState
	armies: readonly Army[]
}

export type CountParams = {
	state: GameState
	empire: number
}

export type ModsCache = Map<number, ModifierSet>

export type ArmyModsParams = {
	state: GameState
	empire: number
	cache: ModsCache
}

export type SourceParams = {
	state: GameState
	empire: number
	source: ArmyPopSource
}

export type PickParams = {
	state: GameState
	empire: number
}

export type BuildableParams = {
	state: GameState
	empire: number
	kind: ArmyKind
}
