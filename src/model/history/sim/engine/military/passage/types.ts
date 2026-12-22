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

export interface PassageCache {
	hierarchyVersion: number
	participants: War["participants"]
	routes: Map<number, Map<number, Passage | null>>
}

export interface RoutesParams {
	state: HistoryState
	from: number
	targets: readonly number[]
	// Realms whose land may be crossed; stateless land always may.
	holders: ReadonlySet<number>
	// Whether to stop at the nearest target instead of reaching all of them.
	nearest: boolean
}

export interface SearchParams extends RoutesParams {
	afloat: boolean
}

export interface WarRoutesParams {
	state: HistoryState
	war: War
	from: number
	targets: readonly number[]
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

export interface UsableParams extends SideParams {
	passage: Passage | null
}

export interface NationLiftParams {
	state: HistoryState
	nation: number
	waterBody: number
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
