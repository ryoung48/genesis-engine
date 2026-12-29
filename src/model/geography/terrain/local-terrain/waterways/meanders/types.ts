export interface MeanderParams {
	// Unit vectors along the middle line, three numbers a point
	xyz: Float64Array
	flows: Float32Array
	bedKm: Float32Array
	// From 0 to 1, how freely the river may swing at each point
	room: Float32Array
	radiusKm: number
	seed: number
	river: number
}

export interface MeanderLine {
	xyz: Float64Array
	flows: Float32Array
	bedKm: Float32Array
	widthKm: Float32Array
}

export interface DriftParams {
	seed: number
	channel: number
	// Distance along the river, in waves
	turn: number
}

export interface DirectionShare {
	// Two points of the middle line, and how much the way between them counts
	from: number
	to: number
	share: number
}

export interface NecksParams {
	line: MeanderLine
	radiusKm: number
}
