import type {
	Point3,
	SegmentDistanceParams,
	SimplifyPolylineParams,
} from "@/model/shared/polyline/types"

function segmentDistanceSquared({
	point,
	start,
	end,
}: SegmentDistanceParams): number {
	const dx = end.x - start.x
	const dy = end.y - start.y
	const dz = end.z - start.z
	const lengthSquared = dx * dx + dy * dy + dz * dz
	const along = lengthSquared
		? Math.max(
				0,
				Math.min(
					1,
					((point.x - start.x) * dx +
						(point.y - start.y) * dy +
						(point.z - start.z) * dz) /
						lengthSquared,
				),
			)
		: 0
	const ex = start.x + along * dx - point.x
	const ey = start.y + along * dy - point.y
	const ez = start.z + along * dz - point.z
	return ex * ex + ey * ey + ez * ez
}

function simplify<T extends Point3>({
	points,
	tolerance,
}: SimplifyPolylineParams<T>): T[] {
	if (points.length < 3) return points
	const keep = new Uint8Array(points.length)
	keep[0] = 1
	keep[points.length - 1] = 1
	const stack: Array<[number, number]> = [[0, points.length - 1]]
	const toleranceSquared = tolerance * tolerance
	while (stack.length) {
		const [low, high] = stack.pop() as [number, number]
		let farthest = -1
		let farthestDistance = toleranceSquared
		for (let i = low + 1; i < high; i++) {
			const distance = segmentDistanceSquared({
				point: points[i],
				start: points[low],
				end: points[high],
			})
			if (distance > farthestDistance) {
				farthestDistance = distance
				farthest = i
			}
		}
		if (farthest < 0) continue
		keep[farthest] = 1
		stack.push([low, farthest], [farthest, high])
	}
	return points.filter((_, i) => keep[i])
}

export const POLYLINE = { simplify }
