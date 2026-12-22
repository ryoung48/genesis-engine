import type { WarSide } from "@/model/history/sim/engine/military/coalition/types"
import type { NavalCoalition } from "@/model/history/sim/engine/military/types"
import type { HistoryState, War } from "@/model/history/sim/engine/state/types"

export interface Passage {
	landKm: number
	seaKm: number
	crossings: number
	// Provinces the last crossing leaves and reaches, and its ocean; -1 when
	// the whole way is by land.
	embark: number
	landing: number
	waterBody: number
}

export interface Landing {
	attacker: number
	province: number
}

export interface OriginParams {
	state: HistoryState
	from: number
	// Realms whose land may be crossed; stateless land always may.
	holders: ReadonlySet<number>
}

export interface Stop {
	province: number
	passage: Passage
}

// Places reached when ships may be used, nearest first, and the walk that
// finds the rest once something needs them.
export interface SeaFrontier {
	settled: Stop[]
	ahead: Generator<Stop, null>
}

// Land borders between habitable provinces.
export interface LandLinks {
	offset: Int32Array
	list: Int32Array
}

// Contiguous land under one realm, or under none.
export interface Regions {
	hierarchyVersion: number
	// Realm holding each province, and each region; -1 for stateless land.
	holderOf: Int32Array
	holder: number[]
	// Region of each province; -1 for desolate land.
	of: Int32Array
	members: number[][]
	neighbors: Set<number>[]
}

export interface RegroupParams {
	regions: Regions
	links: LandLinks
	pending: readonly number[]
}

export interface Exploration extends OriginParams {
	// Regions reached on foot.
	land: ReadonlySet<number>
	sea: SeaFrontier
	// Land passages measured so far, by target.
	routes: Map<number, Passage>
}

export interface PassageCache {
	hierarchyVersion: number
	participants: War["participants"] | null
	byOrigin: Map<number, Exploration>
}

export interface ExplorationsParams {
	state: HistoryState
	owner: HistoryState | War
	participants: War["participants"] | null
}

export interface PassableParams {
	state: HistoryState
	holders: ReadonlySet<number>
	province: number
}

export interface WalkParams extends OriginParams {
	afloat: boolean
}

export interface FirstBySeaParams {
	exploration: Exploration
	wanted: (province: number) => boolean
}

export interface WarOriginParams {
	state: HistoryState
	war: War
	from: number
}

export interface RouteParams extends WarOriginParams {
	target: number
}

export interface BetweenParams {
	state: HistoryState
	nation: number
	other: number
}

export interface DaysParams {
	passage: Passage
	techLevel: number
}

export interface SideParams {
	state: HistoryState
	war: War
	side: WarSide
}

export interface FleetParams extends SideParams {
	waterBody: number
}

export interface CarriedParams extends SideParams {
	site: number
}

export interface ReachesParams extends SideParams {
	from: number
	target: number
}

export interface NationLiftParams {
	state: HistoryState
	nation: number
	waterBody: number
}

export interface VesselsParams {
	state: HistoryState
	nation: number
	soldiers: number
}

export interface LinkParams {
	state: HistoryState
	// Position in the province adjacency list, and the province it leaves.
	link: number
	from: number
}

export interface NavalBase {
	ships: number
	// Port province the fleet lies in; -1 without ships.
	port: number
}

export interface NearestPortParams {
	state: HistoryState
	nation: number
}

export type SideFleet = NavalCoalition
