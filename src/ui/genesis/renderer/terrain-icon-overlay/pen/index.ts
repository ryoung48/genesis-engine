import type {
	HatchParams,
	PenLineParams,
	PenPathParams,
	PenPoint,
	PenStyle,
} from "@/ui/genesis/renderer/terrain-icon-overlay/pen/types"

const STEP = 2.5
const SVG = "http://www.w3.org/2000/svg"
const HATCH_SLANT = 0.45

function trace(path: string): PenPoint[][] {
	return path
		.split("M")
		.filter(Boolean)
		.map((part) => {
			const element = document.createElementNS(SVG, "path")
			element.setAttribute("d", `M${part}`)
			const length = element.getTotalLength()
			const steps = Math.max(2, Math.ceil(length / STEP))
			return Array.from({ length: steps + 1 }, (_, k): PenPoint => {
				const { x, y } = element.getPointAtLength((length * k) / steps)
				return [x, y]
			})
		})
}

function wave(roll: PenStyle["roll"]): (distance: number) => number {
	const slow = roll() * 2 * Math.PI
	const fast = roll() * 2 * Math.PI
	return (distance) =>
		0.65 * Math.sin(distance / 9 + slow) +
		0.35 * Math.sin(distance / 3.7 + fast)
}

function wobble({ points, roll, width }: PenLineParams): PenPoint[] {
	const across = wave(roll)
	const down = wave(roll)
	const reach = 0.7 + width * 0.22
	return points.map(([x, y], k) => [
		x + across(k * STEP) * reach,
		y + down(k * STEP) * reach,
	])
}

function line({ context, points, roll, width }: PenLineParams): void {
	const drawn = wobble({ context, points, roll, width })
	const pressure = wave(roll)
	const last = drawn.length - 1
	for (let k = 0; k < last; k++) {
		const taper = Math.min(1, 0.45 + (4 * Math.min(k, last - k)) / last)
		context.lineWidth = width * taper * (0.85 + 0.4 * pressure(k * STEP * 0.6))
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

function hatch({ path, from, ...style }: HatchParams): void {
	const { context, roll, width } = style
	const points = trace(path).flat()
	const xs = points.map(([x]) => x)
	const ys = points.map(([, y]) => y)
	const left = Math.min(...xs)
	const right = Math.max(...xs)
	const top = Math.min(...ys)
	const bottom = Math.max(...ys)
	const lean = (bottom - top) * HATCH_SLANT
	context.save()
	context.clip(new Path2D(path))
	for (
		let x = left - lean + (right - left) * from;
		x < right;
		x += width * (2.5 + roll() * 1)
	) {
		const start = top + (bottom - top) * 0.15 * roll()
		const steps = Math.max(2, Math.ceil((bottom - start) / STEP))
		line({
			context,
			roll,
			width: width * 0.65,
			points: Array.from(
				{ length: steps + 1 },
				(_, k): PenPoint => [
					x + (lean * k) / steps,
					start + ((bottom - start) * k) / steps,
				],
			),
		})
	}
	context.restore()
}

export const PEN = { stroke, fill, hatch }
