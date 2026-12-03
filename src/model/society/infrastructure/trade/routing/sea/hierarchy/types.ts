export interface HierarchyPairsParams {
	count: number
	edges: Array<[number, number]>
	lengths: ArrayLike<number>
	roots: Uint8Array
	stretch: number
}

export interface BackboneCandidate {
	a: number
	b: number
	weight: number
}
