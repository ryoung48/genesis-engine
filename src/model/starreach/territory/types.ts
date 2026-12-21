import type { GameState } from "@/model/starreach/state/types"
import type { SystemOccupation } from "@/model/starreach/territory/occupation/types"
import type { BuildOutpostCommand, Outpost } from "@/model/starreach/territory/outposts/types"
import type { Project } from "@/model/starreach/territory/projects/types"
import type { BuildStationCommand, Station } from "@/model/starreach/territory/stations/types"
import type { ColonizeCommand } from "@/model/starreach/territory/colonization/types"

export type TerritoryState = {
	projects: Project[]
	outposts: Outpost[]
	stations: Station[]
	occupied: SystemOccupation[]
}

export type TerritoryCommand = BuildOutpostCommand | BuildStationCommand | ColonizeCommand

export type TerritoryParams = {
	state: GameState
	command: TerritoryCommand
}

export type DayParams = {
	state: GameState
}
