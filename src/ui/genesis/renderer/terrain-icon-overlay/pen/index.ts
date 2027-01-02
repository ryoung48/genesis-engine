import { svgPathProperties } from "svg-path-properties"
import type {
	PenBodyParams,
	PenLineParams,
	PenPathParams,
	PenPoint,
	PenStyle,
	ShadeParams,
	Shading,
} from "@/ui/genesis/renderer/terrain-icon-overlay/pen/types"

const STEP = 2.5
/** Marks the inside of a drawing, which hides what is behind it without showing. */
const SILHOUETTE_ALPHA = 0.15
const ROOF_SHADING: Shading = {
	tone: 0.55,
	from: [0.9, 1],
	to: [0.2, 0.2],
	lines: null,
}

const traced = new Map<string, PenPoint[][]>()

function trace(path: string): PenPoint[][] {
	const known = traced.get(path)
	if (known) return known
	const lines = path
		.split("M")
		.filter(Boolean)
		.map((part) => {
			const element = new svgPathProperties(`M${part}`)
			const length = element.getTotalLength()
			const steps = Math.max(2, Math.ceil(length / STEP))
			return Array.from({ length: steps + 1 }, (_, k): PenPoint => {
				const { x, y } = element.getPointAtLength((length * k) / steps)
				return [x, y]
			})
		})
	traced.set(path, lines)
	return lines
}

function wave(roll: PenStyle["roll"]): (distance: number) => number {
	const slow = roll() * 2 * Math.PI
	const fast = roll() * 2 * Math.PI
	return (distance) =>
		0.65 * Math.sin(distance / 9 + slow) +
		0.35 * Math.sin(distance / 3.7 + fast)
}

function wobble({ points, roll, width, shake }: PenLineParams): PenPoint[] {
	const across = wave(roll)
	const down = wave(roll)
	const reach = shake * (0.7 + width * 0.22)
	return points.map(([x, y], k) => [
		x + across(k * STEP) * reach,
		y + down(k * STEP) * reach,
	])
}

function line(params: PenLineParams): void {
	const { context, roll, width, shake } = params
	const drawn = wobble(params)
	const pressure = wave(roll)
	const last = drawn.length - 1
	for (let k = 0; k < last; k++) {
		const taper = Math.min(1, 0.45 + (4 * Math.min(k, last - k)) / last)
		const press = taper * (0.85 + 0.4 * pressure(k * STEP * 0.6))
		context.lineWidth = width * (1 + shake * (press - 1))
		context.beginPath()
		context.moveTo(...drawn[k])
		context.lineTo(...drawn[k + 1])
		context.stroke()
	}
}

function stroke({ path, ...style }: PenPathParams): void {
	for (const points of trace(path)) line({ ...style, points })
}

function outline({ path, ...style }: PenPathParams): void {
	style.context.beginPath()
	for (const points of trace(path)) {
		wobble({ ...style, points }).forEach(([x, y], k) => {
			if (k === 0) style.context.moveTo(x, y)
			else style.context.lineTo(x, y)
		})
		style.context.closePath()
	}
}

function fill(params: PenPathParams): void {
	outline(params)
	params.context.fill()
}

/** Empties the inside of a drawing, so that the ground shows through it, and marks it as taken. */
function clear(params: PenPathParams): void {
	const { context } = params
	const { globalAlpha } = context
	context.globalCompositeOperation = "destination-out"
	fill(params)
	context.globalCompositeOperation = "source-over"
	context.globalAlpha = SILHOUETTE_ALPHA
	fill(params)
	context.globalAlpha = globalAlpha
}

/** A soft tone, densest at `from` and gone at `to`, under slanted lines that thin out the same way. */
function shade({ path, shading, ...style }: ShadeParams): void {
	const { context, roll, width } = style
	const points = trace(path).flat()
	const xs = points.map(([x]) => x)
	const ys = points.map(([, y]) => y)
	const left = Math.min(...xs)
	const top = Math.min(...ys)
	const across = Math.max(...xs) - left
	const down = Math.max(...ys) - top
	const { tone, from, to, lines } = shading
	const gradient = context.createLinearGradient(
		left + across * from[0],
		top + down * from[1],
		left + across * to[0],
		top + down * to[1],
	)
	const alpha = Math.round(tone * 255)
		.toString(16)
		.padStart(2, "0")
	gradient.addColorStop(0, `${style.ink}${alpha}`)
	gradient.addColorStop(1, `${style.ink}00`)
	context.save()
	context.clip(new Path2D(path))
	context.fillStyle = gradient
	context.fillRect(left, top, across, down)
	if (lines) {
		const drop = across * lines.slope
		for (
			let y = top - drop;
			y < top + down;
			y += width * (lines.gap + 0.5 * roll())
		) {
			const depth = Math.max(0, (y + drop / 2 - top) / down)
			const reach = across * (1 - 0.25 * roll())
			const steps = Math.max(2, Math.ceil(reach / STEP))
			line({
				context,
				roll,
				shake: style.shake,
				width: width * (0.75 - 0.4 * depth),
				points: Array.from(
					{ length: steps + 1 },
					(_, k): PenPoint => [
						left + (reach * k) / steps,
						y + (reach * lines.slope * k) / steps,
					],
				),
			})
		}
	}
	context.restore()
}

/** Inside of a building's or ship's piece, in the manner of the trees and mountains; its outline is stroked after. */
function body({ part, backing, ...style }: PenBodyParams): void {
	if (part === "none") return
	if (part === "door") {
		fill(style)
		return
	}
	const { context } = style
	const { fillStyle } = context
	context.fillStyle = backing
	fill(style)
	context.fillStyle = fillStyle
	if (part === "roof") shade({ ...style, shading: ROOF_SHADING })
}

export const PEN = {
	body,
	stroke,
	fill,
	clear,
	shade,
	silhouetteAlpha: SILHOUETTE_ALPHA,
}
