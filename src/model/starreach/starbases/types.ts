import type { Ring } from "@/model/starreach/starbases/rings/types" // M33
import type { GameState } from "@/model/starreach/state/types"

export type OrderKind = "level" | "module" | "building" | "platform"

export type StarbaseOrder = {
	kind: OrderKind
	target: string
	remaining: number
}

export type StarbaseDerived = {
	detection: number
	weaponRange: number
	hangars: string[]
}

export type Starbase = {
	empire: number
	system: number
	level: number
	modules: string[]
	buildings: string[]
	platforms: number
	queue: StarbaseOrder[]
	derived: StarbaseDerived
}

export type StarbasesState = {
	bases: Starbase[]
	rings: Ring[] // M33
}

export type UpgradeStarbaseCommand = {
	kind: "upgrade-starbase"
	empire: number
	system: number
}

export type BuildModuleCommand = {
	kind: "build-starbase-module"
	empire: number
	system: number
	module: string
}

export type BuildBuildingCommand = {
	kind: "build-starbase-building"
	empire: number
	system: number
	building: string
}

export type BuildPlatformCommand = {
	kind: "build-platform"
	empire: number
	system: number
}

export type StarbaseCommand = UpgradeStarbaseCommand | BuildModuleCommand | BuildBuildingCommand | BuildPlatformCommand

export type StarbaseRejection =
	| "invalid-empire"
	| "unknown-starbase"
	| "not-owner"
	| "max-level"
	| "upgrade-queued"
	| "missing-tech"
	| "unknown-item"
	| "no-slot"
	| "duplicate"
	| "level-too-low"
	| "missing-requirement"
	| "platform-capacity"
	| "not-buildable"
	| "queue-full"
	| "not-available"
	| "wrong-site"
	| "excluded"
	| "empire-limit"
	| "unaffordable"
	| "capital-too-low" // M33
	| "planet-blocked" // M33
	| "needs-capital" // M33

export type StarbaseResult = { accepted: true } | { accepted: false; reason: StarbaseRejection }

export type StarbaseParams = {
	state: GameState
	command: StarbaseCommand
}

export type DayParams = {
	state: GameState
}
