import type { HistoryState } from "@/model/history/sim/engine/state/types"

export interface NavalExposure {
	ports: number
	hostile: number
}

export interface NavalExposureCacheEntry {
	hierarchyVersion: number
	relationVersion: number
	exposure: NavalExposure
}

export interface NavalTotals {
	decommissions: number
	shipsLost: number
	crewDeaths: number
	reachViolations: number
}

export interface NationParams {
	state: HistoryState
	nation: number
}

export interface ExposureOfParams extends NationParams {
	provinces: number[]
}

export interface ShareParams {
	exposure: NavalExposure
}

export interface CrewParams {
	techLevel: number
}

export interface PortCountParams {
	state: HistoryState
	provinces: number[]
}

export interface ReachParams extends NationParams {
	waterBody: number
}

export interface SplitParams {
	ships: number
	ports: number[]
}

export interface ReleaseParams {
	state: HistoryState
	from: number
	to: number[]
}
