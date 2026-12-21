import type { StarbaseRejection, Starbase } from "@/model/starreach/starbases/types"
import type { GameState } from "@/model/starreach/state/types"
import type { StarbaseBuildingRow, StarbaseModuleRow, WaystationModuleRow } from "@/model/starreach/tables/types"

export type ModuleCheckParams = {
	state: GameState
	starbase: Starbase
	row: StarbaseModuleRow
}

export type BuildingCheckParams = {
	state: GameState
	starbase: Starbase
	row: StarbaseBuildingRow
}

export type StationCheckParams = {
	state: GameState
	empire: number
	system: number
	row: Pick<WaystationModuleRow, "potential" | "sites">
}

export type RejectionResult = StarbaseRejection | null
