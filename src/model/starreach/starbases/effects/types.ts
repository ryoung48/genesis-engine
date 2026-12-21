import type { Starbase } from "@/model/starreach/starbases/types"
import type { GameState } from "@/model/starreach/state/types"
import type { Predicate, StarbaseStationBonus } from "@/model/starreach/tables/types"

export type HoldsParams = {
	state: GameState
	empire: number
	predicate: Predicate
}

export type BaseStateParams = {
	state: GameState
	starbase: Starbase
}

export type StationFieldParams = BaseStateParams & {
	field: keyof Pick<StarbaseStationBonus, "detection" | "sensorRange" | "hyperlaneRange" | "weaponRange">
}

export type SystemStationParams = {
	state: GameState
	system: number
	kind: "research" | "mining"
}
