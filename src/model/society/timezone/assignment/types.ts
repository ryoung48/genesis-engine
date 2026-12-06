export interface GroupZoneParams {
	centreLonDeg: number
	seed: number
	group: number
}

export interface GroupZone {
	minutes: number
	// [JUSTIFICATION] Only single-zone nations near a zone midpoint have a neighbour tie-break; the rest have no candidate pair.
	ambiguousLowMinutes?: number
}

export interface SplitMinutesParams {
	lonDeg: number
	latDeg: number
	capitalLonDeg: number
}
