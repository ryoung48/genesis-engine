import type { Layers } from "@/model/starreach/designs/layers/types"
import type { ModifierSet } from "@/model/starreach/modifiers/types"
import type { GameState } from "@/model/starreach/state/types"
import type { CivilianCostRow, HullId } from "@/model/starreach/tables/types"

export type CivilianKind = "survey" | "construction" | "colony"

export type NoncombatKind = CivilianKind | "transport"

export type ShipKind = HullId | NoncombatKind

export type ShipCraft = {
	component: string
	capacity: number
	alive: number
	launchLeft: number
}

export type Ship = {
	id: number
	kind: ShipKind
	design: number
	layers: Layers
	max: Layers
	regen: number
	xp: number
	rank: number
	craft: ShipCraft[]
	growth: number // M35 bio growth progress toward the next stage
	federation: number // M51f id of the federation whose fleet capacity holds this ship, NO_FEDERATION otherwise
}

export type CivilianSpec = {
	hull: number
	speed: number
	buildDays: number
	costs: CivilianCostRow[]
	upkeepEnergy: number
	upkeepAlloys: number
}

export type CivilianCostParams = {
	state: GameState
	empire: number
	kind: NoncombatKind
	mods: ModifierSet
}

export type ShipSpec = {
	design: number
	cost: Record<string, number>
	buildDays: number
	upkeepEnergy: number
	upkeepAlloys: number
	upkeepFood: number // M35
	upkeepEntropy: number // M43g
	speed: number
	max: Layers
	regen: number
}

export type KindParams = {
	state: GameState
	empire: number
	kind: ShipKind
}

export type SpecParams = KindParams & {
	design: number
}

export type SpeedParams = {
	state: GameState
	empire: number
	ship: Ship
}

export type FleetSpeedParams = SpeedParams & {
	fleet: number
}

export type CivilianSpeedParams = {
	state: GameState
	empire: number
	kind: NoncombatKind
}

export type UpkeepParams = {
	state: GameState
	empire: number
}

export type DesignRef = {
	state: GameState
	empire: number
	design: number
}

export type CraftOfParams = {
	state: GameState
	empire: number
	design: number
}

export type ScaleParams = {
	value: number
	modifier: number | undefined
}

export type ShipUpkeep = {
	energy: number
	alloys: number
	food: number // M35
	entropy: number // M43g
}

export type ReformParams = SpeedParams & {
	kind: HullId
	design: number
} // M35
