import type { LeaderTarget } from "@/model/starreach/leaders/types"
import type { Sector } from "@/model/starreach/sectors/types"
import type { GameState } from "@/model/starreach/state/types"
import type { LeaderClassId } from "@/model/starreach/tables/types"

export type EmpireStepParams = {
	state: GameState
	empire: number
}

export type RecruitParams = EmpireStepParams & {
	class: LeaderClassId
}

export type PostParams = EmpireStepParams & {
	target: LeaderTarget
}

export type SectorPopsParams = {
	state: GameState
	sector: Sector
}
