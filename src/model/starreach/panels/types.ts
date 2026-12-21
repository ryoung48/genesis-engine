import type { ExplainRequest } from "@/model/starreach/explain/types"
import type { EmpireRelics } from "@/model/starreach/relics/types"
import type { GameState } from "@/model/starreach/state/types"

export type PanelId =
	| "empire"
	| "colony"
	| "tech"
	| "fleets"
	| "diplomacy"
	| "community"
	| "market"
	| "traditions"
	| "politics"
	| "species"
	| "starbases"
	| "designs"
	| "intel"

export type PanelRequest = {
	panel: PanelId
	empire: number
	subject: number
}

export type GovernmentItem = {
	kind: "ethic" | "authority" | "civic" | "origin" | "trait" | "preference"
	id: string
	name: string
	effects: Record<string, number>
	start: import("@/model/starreach/tables/types").OriginStartOp[]
}

export type LeaderCellParams = Pick<PanelParams, "state" | "empire"> & { leader: import("@/model/starreach/leaders/types").Leader }

export type LeaderInfo = {
	id: number
	isRuler: boolean
	isHeir: boolean
	name: string
	role: import("@/model/starreach/tables/types").LeaderClassId
	age: number
	level: number
	xp: number
	ethic: string
	assignment: string
	traits: { name: string; tier: string; rank: number; effects: { scope: string; key: string; value: number; active: boolean }[] }[]
}

export type PanelCell = {
	// [JUSTIFICATION] Only ruler, heir and leader name cells have a leader profile.
	leaders?: LeaderInfo[]
	// [JUSTIFICATION] Only species names carry a phenotype icon.
	phenotype?: string
	// [JUSTIFICATION] Upkeep depends on the actual archetype for species rows.
	speciesType?: import("@/model/starreach/tables/types").SpeciesArchetype
	// [JUSTIFICATION] Only government and species trait cells contain inspectable entries.
	items?: GovernmentItem[]
	text: string
	explain: ExplainRequest | null
}

export type PanelRow = {
	cells: PanelCell[]
}

export type PanelSection = {
	heading: string
	columns: string[]
	rows: PanelRow[]
	// [JUSTIFICATION] Only the colony sidebar splits its sections into tabs; other panels show every section together.
	tab?: string
	// [JUSTIFICATION] Only the colony districts section draws district cards instead of a table.
	districtCards?: DistrictCard[]
	// [JUSTIFICATION] Only the colony jobs section draws stratum cards instead of a table.
	strata?: JobStratum[]
}

export type ResourceAmount = {
	resource: string
	amount: number
}

export type JobTile = {
	name: string
	icon: string
	filled: number
	capacity: number
}

export type JobStratum = {
	name: string
	filled: number
	capacity: number
	jobs: JobTile[]
	upkeep: ResourceAmount[]
	output: ResourceAmount[]
}

export type DistrictCard = {
	title: string
	name: string
	built: number
	queued: number
	max: number
	zones: BuildingZone[]
}

export type BuildingTileStatus = "built" | "queued" | "empty"

export type BuildingTile = {
	name: string
	status: BuildingTileStatus
	days: number
}

export type BuildingZoneStatus = "zoned" | "queued" | "open" | "locked"

export type BuildingZone = {
	slot: string
	zone: string
	status: BuildingZoneStatus
	days: number
	tiles: BuildingTile[]
}

export type ResearchSnapshot = {
	known: string[]
	factor: number
	research: import("@/model/starreach/research/types").EmpireResearch
}

export type PanelView = PanelRequest & {
	// [JUSTIFICATION] Only empire reports include a research tree.
	tree?: ResearchSnapshot
	// [JUSTIFICATION] Only empire reports list settled worlds.
	worlds?: import("@/model/starreach/outliner/types").OutlinerRow[]
	title: string
	sections: PanelSection[]
}

export type PanelParams = PanelRequest & {
	state: GameState
}

export type RelicStatusParams = {
	state: GameState
	holding: EmpireRelics
	relic: string
}
