import type { Leader } from "@/model/starreach/leaders/types"
import type { GameState } from "@/model/starreach/state/types"
import type { AgendaRow, CouncilSeatRow } from "@/model/starreach/tables/types"

export type ActiveAgenda = {
	id: string
	endsDay: number
}

export type EmpireCouncil = {
	cohesion: number
	agenda: string
	progress: number
	cooldowns: Record<string, number>
	active: ActiveAgenda[]
}

export type AssignCouncilorCommand = {
	kind: "assign-councilor"
	empire: number
	leader: number
	position: string
}

export type ReleaseCouncilorCommand = {
	kind: "release-councilor"
	empire: number
	leader: number
}

export type SetAgendaCommand = {
	kind: "set-agenda"
	empire: number
	agenda: string
}

export type CouncilCommand = AssignCouncilorCommand | ReleaseCouncilorCommand | SetAgendaCommand

export type CouncilRejection =
	| "invalid-empire"
	| "unknown-leader"
	| "ruler-locked"
	| "unknown-seat"
	| "wrong-class"
	| "seat-taken"
	| "not-councilor"
	| "unknown-agenda"
	| "agenda-unavailable"
	| "agenda-cooldown"
	| "agenda-current"

export type CouncilResult = { accepted: true } | { accepted: false; reason: CouncilRejection }

export type CouncilParams = {
	state: GameState
	command: CouncilCommand
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type SeatRef = EmpireRef & {
	position: string
}

export type SeatModsParams = EmpireRef & {
	bonus: number
	leader: Leader
	row: CouncilSeatRow
}

export type LaunchParams = EmpireRef & {
	row: AgendaRow
}
