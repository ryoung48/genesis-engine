export interface Point3 {
	x: number
	y: number
	z: number
}

export interface SimplifyPolylineParams<T extends Point3> {
	points: T[]
	tolerance: number
}

export interface SegmentDistanceParams {
	point: Point3
	start: Point3
	end: Point3
}
