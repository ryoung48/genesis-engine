import type {
	BentStrokeParams,
	Plane,
	PlaneParams,
	Point,
	Stroke,
	StrokeInsideParams,
} from "@/model/geography/episodic-lid/strokes/types"
import { SWELLS } from "@/model/geography/lid/swells"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"

function insideKm({ stroke, at: [x, y] }: StrokeInsideParams): number {
	const { points, halfKm } = stroke
	let best = -Infinity
	for (let i = 0; i + 1 < points.length; i++) {
		const [ax, ay] = points[i]
		const dx = points[i + 1][0] - ax
		const dy = points[i + 1][1] - ay
		const t = MATH.clamp01(
			((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy),
		)
		const half = halfKm[i] + (halfKm[i + 1] - halfKm[i]) * t
		best = Math.max(best, half - Math.hypot(x - ax - dx * t, y - ay - dy * t))
	}
	return best
}

function bent({
	rng,
	from,
	heading,
	lengthKm,
	halfKm,
	bend,
}: BentStrokeParams): Stroke {
	const steps = halfKm.length - 1
	const points: Point[] = [from]
	let angle = heading
	for (let i = 0; i < steps; i++) {
		const [x, y] = points[i]
		const km = (lengthKm / steps) * (0.7 + 0.6 * rng())
		points.push([x + km * Math.cos(angle), y + km * Math.sin(angle)])
		angle += bend * (2 * rng() - 1)
	}
	return { points, halfKm: [...halfKm] }
}

function plane({ mesh, centre, turn }: PlaneParams): Plane {
	const side = VEC3.unit(
		VEC3.cross({
			a: centre,
			b: Math.abs(centre[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0],
		}),
	)
	const east = VEC3.rotateAbout({ p: side, axis: centre, angle: turn })
	const north = VEC3.cross({ a: centre, b: east })
	return (region) => {
		const p = VEC3.at({ xyz: mesh.r_xyz, cell: region })
		const km = SWELLS.apartKm({ a: p, b: centre })
		const x = VEC3.dot({ a: p, b: east })
		const y = VEC3.dot({ a: p, b: north })
		const flat = Math.hypot(x, y) || 1
		return [(km * x) / flat, (km * y) / flat]
	}
}

export const STROKES = { insideKm, bent, plane }
