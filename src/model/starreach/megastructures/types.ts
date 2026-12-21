import type { Project } from "@/model/starreach/territory/projects/types"
import type { GameState } from "@/model/starreach/state/types"
import type { MegastructureStage, StageCompletion } from "@/model/starreach/tables/types"

export type MegaSite = {
	id: number
	empire: number
	family: string
	stage: string
	target: string
	system: number
	body: number
	ship: number
	remaining: number
}

export type SiteOverclock = { // M47
	site: number
	mode: string
}

export type CooldownKind = "overclock" | "gun" | "target" // M47

export type Cooldown = { // M47
	kind: CooldownKind
	id: number
	until: number
}

export type MegastructuresState = {
	nextSite: number
	sites: MegaSite[]
	overclocks: SiteOverclock[] // M47
	cooldowns: Cooldown[] // M47
}

export type BuildMegastructureCommand = {
	kind: "build-megastructure"
	empire: number
	ship: number
	family: string
	system: number
	body: number
}

export type UpgradeMegastructureCommand = {
	kind: "upgrade-megastructure"
	empire: number
	site: number
	stage: string
}

export type SetOverclockCommand = { // M47
	kind: "set-overclock"
	empire: number
	site: number
	mode: string
}

export type FireDysonGunCommand = { // M47
	kind: "fire-dyson-gun"
	empire: number
	site: number
	system: number
}

export type MegastructureCommand = BuildMegastructureCommand | UpgradeMegastructureCommand | SetOverclockCommand | FireDysonGunCommand

export type MegastructureRejection =
	| "unknown-family"
	| "unknown-stage"
	| "unknown-site"
	| "wrong-stage"
	| "not-owner"
	| "halted"
	| "limit-reached"
	| "missing-tech"
	| "locked"
	| "site-rule-failed"
	| "invalid-body"
	| "unaffordable"
	| "ship-busy"
	| "unknown-ship"
	| "unknown-system"
	| "unreachable"
	| "unknown-mode" // M47
	| "cooldown" // M47
	| "out-of-range" // M47
	| "own-colony" // M47
	| "no-charge" // M47

export type MegastructureParams = {
	state: GameState
	command: MegastructureCommand
}

export type MegastructureResult = { accepted: true } | { accepted: false; reason: MegastructureRejection }

export type EmpireRef = {
	state: GameState
	empire: number
}

export type SiteRef = {
	state: GameState
	site: number
}

export type SiteRowRef = {
	state: GameState
	site: MegaSite
}

export type StageRef = {
	state: GameState
	empire: number
	stage: MegastructureStage
}

export type CostParams = {
	state: GameState
	empire: number
	cost: Record<string, number>
}

export type BuildParams = {
	state: GameState
	command: BuildMegastructureCommand
}

export type UpgradeParams = {
	state: GameState
	command: UpgradeMegastructureCommand
}

export type CompleteParams = {
	state: GameState
	project: Project
}

export type DayParams = {
	state: GameState
}

export type DistrictsParams = {
	state: GameState
	system: number
}

export type CapsParams = {
	state: GameState
	host: number
	slots: number
}

export type DistrictCaps = {
	generatorCap: number
	miningCap: number
	farmingCap: number
}

export type SpawnParams = {
	state: GameState
	site: MegaSite
	stage: MegastructureStage
}

export type ActiveParams = {
	state: GameState
	empire: number
	completion: StageCompletion
}

export type StageCostParams = {
	state: GameState
	empire: number
	stage: MegastructureStage
}

export type HoldsParams = {
	state: GameState
	site: MegaSite
	empire: number
}

export type OverclockParams = { // M47
	state: GameState
	command: SetOverclockCommand
}

export type FireParams = { // M47
	state: GameState
	command: FireDysonGunCommand
}
