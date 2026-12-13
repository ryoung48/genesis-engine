import * as THREE from "three"
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js"
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js"
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js"
import { createMapProjection } from "@/ui/genesis/renderer/map-projection"
import type {
	BuildTradeFlowOverlayInput,
	TradeFlowOverlay,
	TradeFlowSegmentBuffers,
} from "@/ui/genesis/renderer/types"

const STRIDE = 4
const GLOBE_BASE_RADIUS = 1.012
const MAP_LIFT = 0.012
const LINE_OPACITY = 0.9
const RENDER_ORDER = 997
const CASING_EXTRA_PX = 2
const CASING_OPACITY = 0.45

function appendPolyline(params: {
	segments: number[]
	points: number[][]
}): void {
	const { segments, points } = params
	for (let i = 1; i < points.length; i++)
		segments.push(...points[i - 1], ...points[i])
}

function build(input: BuildTradeFlowOverlayInput): TradeFlowOverlay {
	const projection = createMapProjection(
		input.centerLongitudeDeg,
		input.projectionLatitudeDeg,
	)
	const half = projection.repeatWidth / 2
	const globePoints = (points: readonly number[]) => {
		const result: number[][] = []
		for (let i = 0; i < points.length; i += STRIDE) {
			const radius = GLOBE_BASE_RADIUS + points[i + 3]
			result.push([
				points[i] * radius,
				points[i + 1] * radius,
				points[i + 2] * radius,
			])
		}
		return result
	}
	const mapPoints = (params: {
		points: readonly number[]
		anchorX: number | null
	}) => {
		const result: number[][] = []
		let previousX = params.anchorX
		for (let i = 0; i < params.points.length; i += STRIDE) {
			const projected = projection.projectCartesian(
				params.points[i],
				params.points[i + 1],
				params.points[i + 2],
			)
			const [x, y] = projection.projectRadians(projected.lon, projected.lat, 0)
			let unwrapped = x
			if (previousX !== null) {
				while (unwrapped - previousX > half) unwrapped -= projection.repeatWidth
				while (unwrapped - previousX < -half)
					unwrapped += projection.repeatWidth
			}
			previousX = unwrapped
			result.push([unwrapped, y, MAP_LIFT + params.points[i + 3] * 0.5])
		}
		return result
	}

	const buckets = new Map<number, TradeFlowSegmentBuffers>()
	for (const line of input.lines) {
		const bucket = buckets.get(line.widthPx) ?? {
			globe: [],
			map: [],
			colors: [],
		}
		buckets.set(line.widthPx, bucket)
		const mapArc = mapPoints({ points: line.arc, anchorX: null })
		const mapArrow = mapPoints({
			points: line.arrow,
			anchorX: mapArc[line.tipIndex][0],
		})
		const before = bucket.globe.length
		appendPolyline({ segments: bucket.globe, points: globePoints(line.arc) })
		appendPolyline({ segments: bucket.globe, points: globePoints(line.arrow) })
		appendPolyline({ segments: bucket.map, points: mapArc })
		appendPolyline({ segments: bucket.map, points: mapArrow })
		for (let i = before; i < bucket.globe.length; i += 3)
			bucket.colors.push(...line.color)
	}

	const globe = new THREE.Group()
	const map = new THREE.Group()
	const materials: LineMaterial[] = []
	const mesh = (params: {
		positions: number[]
		colors: number[]
		widthPx: number
		depthTest: boolean
		casing: boolean
	}) => {
		const geometry = new LineSegmentsGeometry()
		geometry.setPositions(params.positions)
		geometry.setColors(
			params.casing ? params.colors.map(() => 0) : params.colors,
		)
		const material = new LineMaterial({
			vertexColors: true,
			linewidth: params.widthPx + (params.casing ? CASING_EXTRA_PX : 0),
			resolution: new THREE.Vector2(...input.canvasSize),
			depthTest: params.depthTest,
			depthWrite: false,
			transparent: true,
			opacity: params.casing ? CASING_OPACITY : LINE_OPACITY,
		})
		materials.push(material)
		const segments = new LineSegments2(geometry, material)
		segments.renderOrder = params.casing ? RENDER_ORDER - 1 : RENDER_ORDER
		return segments
	}
	for (const [widthPx, bucket] of buckets)
		for (const casing of [true, false]) {
			globe.add(
				mesh({
					positions: bucket.globe,
					colors: bucket.colors,
					widthPx,
					depthTest: true,
					casing,
				}),
			)
			map.add(
				mesh({
					positions: bucket.map,
					colors: bucket.colors,
					widthPx,
					depthTest: false,
					casing,
				}),
			)
		}
	globe.visible = input.viewMode === "globe"
	map.visible = input.viewMode !== "globe"
	return { globe, map, materials }
}

export const TRADE_FLOW_OVERLAY = { build }
