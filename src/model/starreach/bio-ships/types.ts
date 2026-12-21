import type { EmpireContext } from "@/model/starreach/conditions/types"
import type { Fleet } from "@/model/starreach/fleets/types"
import type { Ship } from "@/model/starreach/fleets/ships/types"
import type { GameState } from "@/model/starreach/state/types"
import type { HullId } from "@/model/starreach/tables/types"

export type EmpireParams = {
	state: GameState
	empire: number
}

export type ShipParams = EmpireParams & {
	ship: Ship
	aura: number
}

export type AuraParams = EmpireParams & {
	fleet: Fleet
}

export type KindParams = EmpireParams & {
	kind: HullId
}

export type FamilyParams = {
	kind: HullId
}

export type FractionParams = FamilyParams & {
	context: EmpireContext
}
