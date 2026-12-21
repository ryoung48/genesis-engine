export type CsrGraph = {
	adjOffset: Int32Array
	adjList: Int32Array
}

export type BfsParams = {
	graph: CsrGraph
	sources: readonly number[]
	maxHops: number
}

export type BfsResult = {
	dist: Int32Array
	parent: Int32Array
}

export type PathParams = {
	parent: Int32Array
	target: number
}

export type WithoutParams = {
	graph: CsrGraph
	closed: ReadonlySet<number>
}
