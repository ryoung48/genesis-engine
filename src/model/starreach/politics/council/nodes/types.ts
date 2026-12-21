import type { Leader } from "@/model/starreach/leaders/types"
import type { EmpireRef } from "@/model/starreach/politics/council/types"
import type { AgendaRow, CouncilSeatRow } from "@/model/starreach/tables/types"

export type NodeSeatParams = EmpireRef & {
	row: CouncilSeatRow
}

export type NodePositionParams = EmpireRef & {
	position: string
}

export type NodeLeaderParams = {
	leader: Leader
}

export type NodeLevelParams = NodeLeaderParams & {
	level: number
}

export type NodeRestoreParams = EmpireRef & {
	row: AgendaRow
}
