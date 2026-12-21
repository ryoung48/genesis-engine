import type { CrisisLevelRow, CrisisPathId, CrisisPathRow } from "@/model/starreach/tables/types"
import type { GameState } from "@/model/starreach/state/types"
import type { Destruction } from "@/model/starreach/combat/types"

export type PathRecord = {
	empire: number
	path: CrisisPathId
	since: number
	level: number
	levelDay: number
	earned: number
	theses: number
	projects: number
	progress: number
	counters: Record<string, number>
	owners: Record<number, number>
	rewarded: number[]
	nextYearly: number
	techsSeen: number
	worldDay: number
	worldDone: boolean
	capital: number
	modules: Record<string, number>
	building: string
	buildDone: number
	chips: number
	produced: number
	needleDay: number
	needleDone: number
	exodusDone: boolean
	declared: boolean
	hyper: HyperState // M43c
}

export type CoreSystem = {
	system: number
	conduit: boolean
}

export type ConduitMode = "moving" | "terraform" | "station"

export type ConduitRecord = {
	ship: number
	target: number
	mode: ConduitMode
	progress: number
	hostile: boolean
}

export type CrucibleNotice = {
	empire: number
	day: number
}

export type HyperState = {
	core: CoreSystem[]
	conduitDay: number
	stopped: boolean
	won: boolean
	conduits: ConduitRecord[]
	targets: { system: number; until: number }[]
	crisisStars: number[]
	firestorm: Record<number, number>
	spawned: number
	killed: number
	ignited: number
	lost: number
	ended: "" | "won" | "stopped"
	crucible: number
	halted: boolean
	notices: CrucibleNotice[]
	warsDay: number
}

export type QueenState = {
	stage: number
	radius: number
	storm: number[]
	doomStart: number
	doom: number
	doomStage: number
	nextHit: number
	fogged: boolean
	victorious: boolean
	warDeclared: boolean
	buffed: boolean
}

export type CrisisPathsState = {
	records: PathRecord[]
	queen: QueenState
}

export type StateRef = {
	state: GameState
}

export type EmpireRef = StateRef & {
	empire: number
}

export type RecordRef = StateRef & {
	record: PathRecord
}

export type PathRef = {
	path: CrisisPathId
}

export type LevelRef = PathRef & {
	level: number
}

export type KillsRef = StateRef & {
	destroyed: Destruction[]
}

export type PathRows = {
	row: CrisisPathRow
	levels: CrisisLevelRow[]
}
