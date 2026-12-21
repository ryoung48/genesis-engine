import type { GameState } from "@/model/starreach/state/types"
import type { Project } from "@/model/starreach/territory/projects/types"

export type Station = {
	empire: number
	body: number
}

export type BuildStationCommand = {
	kind: "build-station"
	empire: number
	ship: number
	body: number
}

export type StationParams = {
	state: GameState
	command: BuildStationCommand
}

export type BodyParams = {
	state: GameState
	body: number
}

export type OpenDepositsParams = {
	state: GameState
	body: number
	empire: number
}

export type SystemParams = {
	state: GameState
	system: number
}

export type EmpireStationsParams = {
	state: GameState
	empire: number
}

export type StationCandidate = {
	body: number
	output: number
	produces: Record<string, number>
}

export type CompleteParams = {
	state: GameState
	project: Project
}
