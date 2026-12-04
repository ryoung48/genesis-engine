import type {
	Bounds,
	BrushStrokeParams,
	CircleParams,
	NibStrokeParams,
	PenDrawParams,
	PenMeasureParams,
	PenShapes,
	PenStroke,
	PressureParams,
	SplineAxisParams,
	ViewBoxParams,
} from "@/ui/conscripts/pen/types"
import type { GlyphImage, GlyphPoint } from "@/ui/conscripts/types"

const SAMPLE_STEP = 0.03
const CORNER_TURN = 0.35
const FIT_MARGIN = 0.08

function spline({ a, b, c, d, t }: SplineAxisParams): number {
	return (
		0.5 *
		(2 * b +
			(c - a) * t +
			(2 * a - 5 * b + 4 * c - d) * t * t +
			(3 * b - a - 3 * c + d) * t * t * t)
	)
}

function trace(stroke: PenStroke): GlyphPoint[] {
	const points = stroke.points.filter(
		(point, index, all) =>
			index === 0 ||
			Math.hypot(point.x - all[index - 1].x, point.y - all[index - 1].y) > 1e-6,
	)
	const out: GlyphPoint[] = [points[0]]
	for (let i = 0; i < points.length - 1; i++) {
		const p1 = points[i]
		const p2 = points[i + 1]
		const p0 = points[i - 1] ?? p1
		const p3 = points[i + 2] ?? p2
		const steps = Math.max(
			1,
			Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / SAMPLE_STEP),
		)
		for (let s = 1; s <= steps; s++) {
			const t = s / steps
			out.push(
				stroke.smooth
					? {
							x: spline({ a: p0.x, b: p1.x, c: p2.x, d: p3.x, t }),
							y: spline({ a: p0.y, b: p1.y, c: p2.y, d: p3.y, t }),
						}
					: { x: p1.x + (p2.x - p1.x) * t, y: p1.y + (p2.y - p1.y) * t },
			)
		}
	}
	return out
}

function arcFractions(points: GlyphPoint[]): number[] {
	const lengths = [0]
	for (let i = 1; i < points.length; i++) {
		lengths.push(
			lengths[i - 1] +
				Math.hypot(
					points[i].x - points[i - 1].x,
					points[i].y - points[i - 1].y,
				),
		)
	}
	const total = lengths[lengths.length - 1] || 1
	return lengths.map((length) => length / total)
}

function pressure({ profile, t }: PressureParams): number {
	switch (profile) {
		case "even":
			return 1
		case "press":
			return 1 - 0.3 * Math.sin(Math.PI * t)
		case "taperEnd":
			return 1.1 - 0.95 * t ** 1.4
		case "flare":
			return t < 0.8 ? 0.45 + 0.9 * (t / 0.8) : 1.35 - 4.5 * (t - 0.8)
		case "hook":
			return t < 0.8
				? 1 - 0.2 * Math.sin((Math.PI * t) / 0.8)
				: 1 - 3.5 * (t - 0.8)
		case "dot":
			return 0.6 + 1.1 * Math.sin(Math.PI * Math.min(1, t ** 0.7))
		case "blade":
			return 0.06 + 1.1 * Math.sin(Math.PI * t) ** 0.7
		case "spike":
			return 0.06 + 1.1 * (1 - t) ** 0.8
	}
}

function oriented(polygon: GlyphPoint[]): GlyphPoint[] {
	let area = 0
	for (let i = 0; i < polygon.length; i++) {
		const a = polygon[i]
		const b = polygon[(i + 1) % polygon.length]
		area += a.x * b.y - b.x * a.y
	}
	return area < 0 ? [...polygon].reverse() : polygon
}

function brushShapes({ stroke, pen }: BrushStrokeParams): PenShapes {
	const points = trace(stroke)
	if (points.length < 2) return { polygons: [], circles: [] }
	const fractions = arcFractions(points)
	const angles = points
		.slice(1)
		.map((point, i) => Math.atan2(point.y - points[i].y, point.x - points[i].x))
	const halfWidth = (index: number) => (angle: number) =>
		pen.weight *
		stroke.weight *
		pressure({ profile: stroke.profile, t: fractions[index] }) *
		(1 - pen.contrast + pen.contrast * Math.abs(Math.sin(angle - pen.angle)))
	const pointAngle = (index: number) => {
		if (index === 0) return angles[0]
		if (index === angles.length) return angles[angles.length - 1]
		const a = angles[index - 1]
		const b = angles[index]
		return Math.atan2(Math.sin(a) + Math.sin(b), Math.cos(a) + Math.cos(b))
	}
	const polygons: GlyphPoint[][] = []
	const circles: CircleParams[] = [
		{ center: points[0], radius: halfWidth(0)(angles[0]) },
		{
			center: points[points.length - 1],
			radius: halfWidth(points.length - 1)(angles[angles.length - 1]),
		},
	]
	let runStart = 0
	for (let i = 1; i <= angles.length; i++) {
		const turn =
			i < angles.length
				? Math.abs(
						Math.atan2(
							Math.sin(angles[i] - angles[i - 1]),
							Math.cos(angles[i] - angles[i - 1]),
						),
					)
				: 0
		const sharp = turn > CORNER_TURN
		if (!sharp && i < angles.length) continue
		const left: GlyphPoint[] = []
		const right: GlyphPoint[] = []
		for (let k = runStart; k <= i; k++) {
			const angle =
				k === runStart && k > 0
					? angles[k]
					: k === i && i < angles.length
						? angles[k - 1]
						: pointAngle(k)
			const width = halfWidth(k)(angle)
			const nx = -Math.sin(angle) * width
			const ny = Math.cos(angle) * width
			left.push({ x: points[k].x + nx, y: points[k].y + ny })
			right.push({ x: points[k].x - nx, y: points[k].y - ny })
		}
		polygons.push(oriented([...left, ...right.reverse()]))
		if (sharp) {
			circles.push({
				center: points[i],
				radius: Math.max(halfWidth(i)(angles[i - 1]), halfWidth(i)(angles[i])),
			})
		}
		runStart = i
	}
	return { polygons, circles }
}

function nibShapes({ stroke, pen }: NibStrokeParams): PenShapes {
	const points = trace(stroke)
	if (points.length < 2) return { polygons: [], circles: [] }
	const fractions = arcFractions(points)
	const hx = (Math.cos(pen.angle) * pen.width * stroke.weight) / 2
	const hy = (Math.sin(pen.angle) * pen.width * stroke.weight) / 2
	const polygons: GlyphPoint[][] = []
	for (let i = 0; i < points.length - 1; i++) {
		const p = points[i]
		const q = points[i + 1]
		const length = Math.hypot(q.x - p.x, q.y - p.y) || 1
		const nx = -(q.y - p.y) / length
		const ny = (q.x - p.x) / length
		const side = hx * nx + hy * ny >= 0 ? 1 : -1
		const offset = (index: number) => {
			const scale = pressure({ profile: stroke.profile, t: fractions[index] })
			return {
				x: hx * scale + (nx * pen.hairline * side) / 2,
				y: hy * scale + (ny * pen.hairline * side) / 2,
			}
		}
		const a = offset(i)
		const b = offset(i + 1)
		polygons.push(
			oriented([
				{ x: p.x + a.x, y: p.y + a.y },
				{ x: q.x + b.x, y: q.y + b.y },
				{ x: q.x - b.x, y: q.y - b.y },
				{ x: p.x - a.x, y: p.y - a.y },
			]),
		)
	}
	return { polygons, circles: [] }
}

function format(value: number): string {
	return (Math.round(value * 1000) / 1000).toString()
}

function bounds(shapes: PenShapes): Bounds {
	const box = {
		minX: Number.POSITIVE_INFINITY,
		minY: Number.POSITIVE_INFINITY,
		maxX: Number.NEGATIVE_INFINITY,
		maxY: Number.NEGATIVE_INFINITY,
	}
	for (const polygon of shapes.polygons) {
		for (const point of polygon) {
			box.minX = Math.min(box.minX, point.x)
			box.minY = Math.min(box.minY, point.y)
			box.maxX = Math.max(box.maxX, point.x)
			box.maxY = Math.max(box.maxY, point.y)
		}
	}
	for (const { center, radius } of shapes.circles) {
		box.minX = Math.min(box.minX, center.x - radius)
		box.minY = Math.min(box.minY, center.y - radius)
		box.maxX = Math.max(box.maxX, center.x + radius)
		box.maxY = Math.max(box.maxY, center.y + radius)
	}
	return box
}

function viewBox({ shapes, frame }: ViewBoxParams): string {
	if (frame !== "fit") {
		return [frame.x, frame.y, frame.width, frame.height].map(format).join(" ")
	}
	const box = bounds(shapes)
	if (!Number.isFinite(box.minX)) return "0 0 1 1"
	return [
		box.minX - FIT_MARGIN,
		box.minY - FIT_MARGIN,
		box.maxX - box.minX + FIT_MARGIN * 2,
		box.maxY - box.minY + FIT_MARGIN * 2,
	]
		.map(format)
		.join(" ")
}

function shapesOf({ strokes, pen }: PenMeasureParams): PenShapes {
	const shapes: PenShapes = { polygons: [], circles: [] }
	for (const stroke of strokes) {
		const next =
			pen.kind === "brush"
				? brushShapes({ stroke, pen })
				: nibShapes({ stroke, pen })
		shapes.polygons.push(...next.polygons)
		shapes.circles.push(...next.circles)
	}
	return shapes
}

function measure(params: PenMeasureParams): Bounds {
	return bounds(shapesOf(params))
}

function draw({ strokes, pen, frame }: PenDrawParams): GlyphImage {
	const shapes = shapesOf({ strokes, pen })
	const parts: string[] = shapes.polygons.map(
		(polygon) =>
			`M${polygon.map((point) => `${format(point.x)} ${format(point.y)}`).join("L")}Z`,
	)
	for (const { center, radius } of shapes.circles) {
		const r = format(radius)
		parts.push(
			`M${format(center.x + radius)} ${format(center.y)}A${r} ${r} 0 1 1 ${format(center.x - radius)} ${format(center.y)}A${r} ${r} 0 1 1 ${format(center.x + radius)} ${format(center.y)}Z`,
		)
	}
	return { path: parts.join(""), viewBox: viewBox({ shapes, frame }) }
}

export const PEN = { draw, measure }
