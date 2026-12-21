import type { Hit } from "@/model/starreach/combat/types"
import type { Fleet } from "@/model/starreach/fleets/types"
import type { Ship, ShipCraft } from "@/model/starreach/fleets/ships/types"
import type { GameState } from "@/model/starreach/state/types"
import type { CraftRow } from "@/model/starreach/tables/types"

export type ActiveCraft = {
	pool: ShipCraft
	row: CraftRow
}

export type ShipRef = {
	ship: Ship
}

export type DefenseParams = {
	state: GameState
	fleets: readonly Fleet[]
	empire: number
}

export type InterceptParams = {
	hits: readonly Hit[]
	capacity: ReadonlyMap<number, number>
}

export type DefenderParams = {
	hit: Hit
}
