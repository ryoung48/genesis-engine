import * as THREE from "three"
import { uiTradeFlows as style, uiParchment } from "@/ui/components/tokens"
import type { GenesisContext } from "@/ui/genesis/renderer/genesis-scene/context"
import { SCREEN_OVERLAY } from "@/ui/genesis/renderer/screen-overlay"
import type { ScreenPoint } from "@/ui/genesis/renderer/screen-overlay/types"
import type {
	PaintParams,
	PlacedLine,
	PlaceLineParams,
	TradeFlowScene,
	TrimParams,
} from "@/ui/genesis/renderer/trade-flow-overlay/types"
import type { TradeFlowDot } from "@/ui/genesis/shared/trade-flows/types"

const GLOBE_DEFAULT_DISTANCE = 3
const COPY_MARGIN = 0.05

function place({ line, project, repeatPx }: PlaceLineParams): PlacedLine {
	const pieces: ScreenPoint[][] = []
	let piece: ScreenPoint[] = []
	let previousX: number | null = null
	let reachesEnd = false
	for (const position of line.points) {
		const at = project(position)
		reachesEnd = at !== null
		if (!at) {
			if (piece.length > 1) pieces.push(piece)
			piece = []
			continue
		}
		if (repeatPx > 0 && previousX !== null)
			at.x += Math.round((previousX - at.x) / repeatPx) * repeatPx
		previousX = at.x
		piece.push(at)
	}
	if (piece.length > 1) pieces.push(piece)
	return { line, pieces, reachesEnd: reachesEnd && piece.length > 1 }
}

// Cuts the last pixels off a route, so its head meets the edge of the dot.
function trim({ points, distance }: TrimParams): ScreenPoint[] {
	let left = distance
	for (let i = points.length - 1; i > 0; i--) {
		const a = points[i - 1]
		const b = points[i]
		const length = Math.hypot(b.x - a.x, b.y - a.y)
		if (length > left) {
			const t = 1 - left / length
			return [
				...points.slice(0, i),
				{ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
			]
		}
		left -= length
	}
	return points.slice(0, 1)
}

const parchmentInk = new THREE.Color(uiParchment.tradeFlow.ink)

function inkedColor(color: string): string {
	return new THREE.Color(color)
		.lerp(parchmentInk, uiParchment.tradeFlow.fade)
		.getStyle()
}

function paint({ context, scene, shiftX, parchment }: PaintParams): void {
	const colors = parchment ? uiParchment.tradeFlow : style
	const { lines, dots, radii, scale } = scene
	context.lineCap = "round"
	context.lineJoin = "round"
	for (const { line, pieces, reachesEnd } of lines) {
		const size = Math.sqrt(line.share)
		const width = (style.lineMinPx + style.lineGrowthPx * size) * scale
		const head = (style.headMinPx + style.headGrowthPx * size) * scale
		const edge = line.light ? colors.darkEdge : colors.lightEdge
		const color = parchment ? inkedColor(line.color) : line.color
		context.beginPath()
		const headPath = new Path2D()
		pieces.forEach((piece, i) => {
			const arrives = reachesEnd && i === pieces.length - 1
			const route = arrives
				? trim({ points: piece, distance: radii.get(line.toRegion) ?? 0 })
				: piece
			const shaft = arrives
				? trim({ points: route, distance: head * style.headOverlap })
				: route
			shaft.forEach(({ x, y }, k) => {
				if (k === 0) context.moveTo(x + shiftX, y)
				else context.lineTo(x + shiftX, y)
			})
			if (!arrives || route.length < 2) return
			const tip = route[route.length - 1]
			const back = trim({ points: route, distance: head }).at(-1) ?? tip
			const length = Math.hypot(tip.x - back.x, tip.y - back.y) || 1
			const sideX = (-(tip.y - back.y) / length) * head * style.headHalfWidth
			const sideY = ((tip.x - back.x) / length) * head * style.headHalfWidth
			headPath.moveTo(tip.x + shiftX, tip.y)
			headPath.lineTo(back.x + sideX + shiftX, back.y + sideY)
			headPath.lineTo(back.x - sideX + shiftX, back.y - sideY)
			headPath.closePath()
		})
		context.strokeStyle = edge
		context.lineWidth = width + style.edgePx * 2
		context.stroke()
		context.lineWidth = style.edgePx * 2
		context.stroke(headPath)
		context.strokeStyle = color
		context.fillStyle = color
		context.lineWidth = width
		context.stroke()
		context.fill(headPath)
	}
	context.strokeStyle = colors.dotRing
	context.lineWidth = style.edgePx
	for (const { dot, at } of dots) {
		context.beginPath()
		context.arc(at.x + shiftX, at.y, radii.get(dot.region) ?? 0, 0, Math.PI * 2)
		context.fillStyle = dot.end ? colors.endDot : colors.dot
		context.fill()
		context.stroke()
	}
}

function create(ctx: GenesisContext) {
	const overlay = SCREEN_OVERLAY.create(ctx)
	const point = new THREE.Vector3()
	let drawn = false

	function draw() {
		const parchment = ctx.parchmentVisible
		const layer = ctx.tradeFlowLayer
		if (!layer && !drawn) return
		drawn = layer !== null
		const frame = overlay.begin()
		if (!frame || !layer) return
		const { context, width, map } = frame
		const project = (position: readonly number[], copy = 0) => {
			point.set(position[0], position[1], position[2])
			return frame.project({ point, copy })
		}
		const zoom = map
			? ctx.mapCamera.zoom
			: GLOBE_DEFAULT_DISTANCE / ctx.camera.position.length()
		const scale = Math.max(
			1,
			Math.min(style.maxScale, zoom ** style.zoomExponent),
		)
		const radius = ({ share }: TradeFlowDot) =>
			(style.dotMinPx + style.dotGrowthPx * Math.sqrt(share)) * scale
		const origin = map ? project([1, 0, 0]) : null
		const next = map ? project([1, 0, 0], 1) : null
		const repeatPx = origin && next ? next.x - origin.x : 0
		const scene: TradeFlowScene = {
			lines: layer.lines
				.map((line) => place({ line, project, repeatPx }))
				.filter(({ pieces }) => pieces.length > 0),
			dots: layer.dots.flatMap((dot) => {
				const at = project(dot.position)
				return at ? [{ dot, at }] : []
			}),
			radii: new Map(layer.dots.map((dot) => [dot.region, radius(dot)])),
			scale,
		}
		if (repeatPx <= 0) {
			paint({ context, scene, shiftX: 0, parchment })
			return
		}
		const margin = repeatPx * COPY_MARGIN
		const xs = scene.dots.map(({ at }) => at.x)
		const first = Math.ceil((-margin - Math.max(...xs)) / repeatPx)
		const last = Math.floor((width + margin - Math.min(...xs)) / repeatPx)
		for (let copy = first; copy <= last; copy++)
			paint({ context, scene, shiftX: copy * repeatPx, parchment })
	}

	return { draw, dispose: overlay.dispose }
}

export const TRADE_FLOW_OVERLAY = { create }
