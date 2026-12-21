import type { GameState } from "@/model/starreach/state/types"
import type { ArtifactActionRow } from "@/model/starreach/tables/types"

export type EmpireStepParams = {
	state: GameState
	empire: number
}

export type EligibleParams = {
	state: GameState
	empire: number
	row: ArtifactActionRow
}
