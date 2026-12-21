import type { Fleet } from "@/model/starreach/fleets/types"
import type { Ship } from "@/model/starreach/fleets/ships/types"
import type { PathRecord } from "@/model/starreach/crisis-paths/types"
import type { GameState } from "@/model/starreach/state/types"

export type ConduitRef = {
	state: GameState
	record: PathRecord
}

export type SystemRef = ConduitRef & {
	system: number
}

export type Targets = {
	friendly: number
	hostile: number
}

export type SpawnRef = ConduitRef & {
	target: number
	hostile: boolean
}

export type LocatedShip = {
	fleet: Fleet
	ship: Ship
}

export type DesignKind = "conduit" | "station"

export type DesignRef = {
	state: GameState
	empire: number
	kind: DesignKind
}

export type PickRef = {
	state: GameState
	rows: number[]
	key: string
}
