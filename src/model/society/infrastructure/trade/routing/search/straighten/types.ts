export interface StepCostParams {
	from: number
	to: number
}

export interface StraightenParams {
	path: number[]
	r_xyz: Float32Array
	adjOffset: Int32Array
	adjList: Int32Array
	passable: (region: number) => boolean
	stepCost: (params: StepCostParams) => number
}

export interface ShortcutParams extends StraightenParams {
	reach: number
}

export interface AdjacentParams {
	adjOffset: Int32Array
	adjList: Int32Array
	from: number
	to: number
}
