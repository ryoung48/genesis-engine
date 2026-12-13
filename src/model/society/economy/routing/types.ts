export interface DistancesParams {
	marketCount: number
	linkOffset: Int32Array
	linkList: Int32Array
	linkDecimas: Float32Array
}

export interface Distances {
	marketCount: number
	decimas: Float64Array
	hops: Uint8Array
	via: Int32Array
	linkFrom: Int32Array
	linkReverse: Int32Array
	reachDecimas: Float64Array
}

export interface RouteLog {
	origin: number[]
	destination: number[]
	good: number[]
	amount: number[]
}

export interface AllocateParams {
	good: number
	net: Float64Array
	distances: Distances
	log: RouteLog
	exports: Float64Array
	imports: Float64Array
}

export interface RouteRecords {
	origin: Int32Array
	destination: Int32Array
	good: Int32Array
	amount: Float64Array
	hops: Uint8Array
}

export interface RoutesParams {
	log: RouteLog
	distances: Distances
}

export interface ToLinksParams {
	routes: RouteRecords
	distances: Distances
	goodCount: number
	linkCount: number
}

export interface RoundParams {
	supply: Float64Array
	demand: Float64Array
	decay: Float64Array
	sinkCount: number
}
