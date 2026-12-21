export type PowerParams = {
	power: number
	min: number
	max: number
}

export type TrackPlaceParams = {
	tracks: Float32Array
	index: number
	positions: Float32Array
	elapsedDays: number
}

export type Placement = {
	x: number
	y: number
	angle: number
	moving: boolean
	empire: number
	power: number
	role: import("@/model/starreach/fleets/types").FleetRole
	id: number
	ships: number
	workPercent: number
	to: number
	system: number
}

export type PaceParams = {
	daysPerSecond: number
	elapsedMs: number
}
