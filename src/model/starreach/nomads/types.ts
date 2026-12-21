import type { ContractEventsState } from "@/model/starreach/nomads/contracts/events/types"
import type { Layers } from "@/model/starreach/designs/layers/types"
import type { WeaponGroup } from "@/model/starreach/designs/stats/types"
import type { GrantDiet, ArkshipKind } from "@/model/starreach/tables/types"
import type { GameState } from "@/model/starreach/state/types"

export type NomadOrderKind = "level" | "module" | "spinal" | "building" // M37b

export type NomadOrder = {
	kind: NomadOrderKind
	target: string
	remaining: number
}

export type Arkship = {
	id: number
	empire: number
	level: string
	system: number
	body: number
	modules: string[]
	order: NomadOrder | null
	destination: number
	arriveDay: number
	harvestBody: number
	harvestDone: number
	collectDone: number
	idleSince: number
	layers: Layers
	disabled: boolean
	weapons: WeaponGroup[]
	spinal: string
	buildings: string[]
	compact: number
	action: ArkshipAction | null
	cooldowns: Record<string, number>
}

export type ArkshipAction = {
	kind: "exodus-jump"
	target: number
	remaining: number
}

export type WaystationOrder = { remaining: number } & ({ module: string } | { level: string })
export type StationUpgradeParams = { state: GameState; station: Waystation }

export type Waystation = {
	id: number
	empire: number
	system: number
	level: string
	modules: string[]
	order: WaystationOrder | null
	stockpile: Record<string, number>
	disabled: boolean
	armor: number
	hull: number
}

export type WaystationProject = {
	empire: number
	system: number
	remaining: number
}

export type ArkBuild = {
	empire: number
	kind: ArkshipKind
	remaining: number
} // M37b

export type ContractKind = "harvest" | "deep-scan" | "build-waystation" | "onboard-physics" | "onboard-society" | "onboard-engineering" | "onboard-minerals" | "onboard-energy" | "onboard-food" | "megastructure-support" | "clear-blockers" | "diplomatic-support" | "espionage-support" | "espionage-support-2" | "espionage-support-3" | "espionage-support-4" | "join-war" | "colony-startup" | "sightseeing" | "raid"

export type Contract = {
	id: number
	kind: ContractKind
	progress: number
	issuer: number
	carrier: number
	resource: string
	system: number
	expires: number
	started: number
	targets: number[]
	stage: number
	body: number
	sites: ContractSite[]
} // M38 harvest contract; [JUSTIFICATION] carrier is the accepting arkship id and started the day it was accepted, both -1 while the contract is open; targets are the bodies flagged as points of interest at accept (HarvestResource.txt on_accept)

export type SystemFlag = {
	flag: string
	system: number
	until: number
}

export type ContractSite = {
	system: number
	project: number
}

export type SpySupport = {
	empire: number
	target: number
	until: number
	mult: number
}

export type RaidTrack = {
	contract: number
	colony: number
	mark: number
}

export type ColonySupport = {
	kind: "startup" | "sightseeing"
	colony: number
	until: number
}

export type HarvestBlock = {
	body: number
	until: number
}

export type NomadStats = {
	moves: number
	strandedMoves: number
	harvests: number
	waystations: number
	modules: number
	upgrades: number
	arkships: number
	contractsIssued: number
	contractsDone: number
	contractsLapsed: number
	contractsByKind: Record<string, { issued: number; done: number; lapsed: number }>
	unbuiltOptions: Record<string, number>
}

export type Recovery = {
	arkship: number
	start: number
	progress: number
}

export type Reserve = {
	empire: number
	level: number
	stock: number
}

export type NomadsState = {
	arkships: Arkship[]
	waystations: Waystation[]
	projects: WaystationProject[]
	builds: ArkBuild[]
	contracts: Contract[]
	completed: Record<number, number>
	blocked: HarvestBlock[]
	issueAt: Record<number, number>
	kindsDone: Record<number, string[]>
	flags: SystemFlag[]
	supports: SpySupport[]
	colonySupports: ColonySupport[]
	raidTracks: RaidTrack[]
	events: ContractEventsState
	scanned: number[]
	marked: string[]
	recoveries: Recovery[]
	reserves: Reserve[]
	nextId: number
	stats: NomadStats
}

export type StateRef = { state: GameState }

export type EmpireRef = { state: GameState; empire: number }

export type GrantRef = EmpireRef & { when: GrantDiet }

export type ArkshipRef = { state: GameState; arkship: Arkship }

export type SystemRef = { state: GameState; system: number }

export type NomadRejection = "unknown-arkship" | "busy" | "unaffordable" | "locked" | "no-slot" | "unknown-row" | "max-level" | "owned-elsewhere" | "waystation-exists" | "no-tech" | "not-available" | "wrong-site" | "expelled" | "cooldown" | "out-of-range" | "closed"

export type NomadResult = { accepted: true } | { accepted: false; reason: NomadRejection }

export type ModuleOrderParams = { state: GameState; arkship: Arkship; module: string }

export type BuildingOrderParams = { state: GameState; arkship: Arkship; building: string }

export type LaunchParams = { state: GameState; empire: number; system: number; kind: ArkshipKind }

export type ArkBuildParams = { state: GameState; empire: number; kind: ArkshipKind }

export type UpgradeParams = { state: GameState; arkship: Arkship }

export type WaystationBuildParams = { state: GameState; empire: number; system: number; contract: boolean }

export type WaystationModuleParams = { state: GameState; station: Waystation; module: string }
