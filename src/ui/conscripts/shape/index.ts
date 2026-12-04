import type { SharedRng } from "@/model/shared/random/rng"
import type {
	ArcParams,
	FitParams,
	GridPathParams,
	TurnParams,
} from "@/ui/conscripts/shape/types"
import type { GlyphPoint } from "@/ui/conscripts/types"

const ARC_STEP = 0.12
const GRID = [0.12, 0.5, 0.88]

function arc({ cx, cy, rx, ry, from, to }: ArcParams): GlyphPoint[] {
	const steps = Math.max(2, Math.ceil(Math.abs(to - from) / ARC_STEP))
	return Array.from({ length: steps + 1 }, (_, i) => {
		const angle = from + ((to - from) * i) / steps
		return { x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry }
	})
}

function fit({ points, box }: FitParams): GlyphPoint[] {
	return points.map((point) => ({
		x: box.x + point.x * box.width,
		y: box.y + point.y * box.height,
	}))
}

function turn({ points, quarter, mirror }: TurnParams): GlyphPoint[] {
	return points.map((point) => {
		let x = mirror ? 1 - point.x : point.x
		let y = point.y
		for (let i = 0; i < quarter; i++) {
			const next = 1 - y
			y = x
			x = next
		}
		return { x, y }
	})
}

function gridPath({ rng, count }: GridPathParams): GlyphPoint[] {
	const points: GlyphPoint[] = [{ x: rng.choice(GRID), y: rng.choice(GRID) }]
	while (points.length < count) {
		const last = points[points.length - 1]
		const before = points[points.length - 2]
		const next = { x: rng.choice(GRID), y: rng.choice(GRID) }
		const repeats = next.x === last.x && next.y === last.y
		const backtracks = before && next.x === before.x && next.y === before.y
		if (!repeats && !backtracks) points.push(next)
	}
	return points
}

function randomArc(rng: SharedRng): GlyphPoint[] {
	const from = (rng.randint(0, 3) * Math.PI) / 2
	const sweep = rng.choice([Math.PI, Math.PI * 1.5, Math.PI * 2])
	return arc({ cx: 0.5, cy: 0.5, rx: 0.38, ry: 0.38, from, to: from + sweep })
}

export const SHAPE = { arc, fit, turn, gridPath, randomArc }
