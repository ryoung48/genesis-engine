import type { PathRecord } from "@/model/starreach/crisis-paths/types"
import type { MegaSite } from "@/model/starreach/megastructures/types"
import type { GameState } from "@/model/starreach/state/types"
import type { WarRecord } from "@/model/starreach/war/types"

export type CrucibleRef = {
	state: GameState
	record: PathRecord
}

export type CrucibleSiteRef = CrucibleRef & {
	site: MegaSite
}

export type CrucibleOwnerRef = CrucibleSiteRef & {
	owner: number
}

export type CrucibleEmpireRef = CrucibleRef & {
	empire: number
}

export type CrucibleWarRef = CrucibleRef & {
	war: WarRecord
}

export type RewardRow = {
	resource: string
	mult: number
	min: number
	max: number
}

export type RewardRef = {
	state: GameState
	empire: number
	rows: RewardRow[]
}
