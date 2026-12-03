export interface EdgeEndpoints {
	a: number
	b: number
}

export interface GreedySpannerParams {
	count: number
	edges: Array<[number, number]>
	seed: Array<[number, number]>
	stretch: number
	length: (edge: EdgeEndpoints) => number
}

export interface WithinBoundParams {
	from: number
	to: number
	bound: number
}
