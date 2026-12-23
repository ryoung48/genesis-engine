import * as THREE from "three"
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js"
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js"
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js"
import { RIVER_REGIME } from "@/model/geography/terrain/rivers/regime"
import type { RiverRegime } from "@/model/geography/terrain/rivers/regime/types"
import { createMapProjection } from "@/ui/genesis/renderer/map-projection"
import { TERRAIN_ELEVATION_SCALE } from "@/ui/genesis/renderer/overlay-builders/shared"
import type {
	GenesisViewMode,
	RiverBatch,
	RiverBatcherBuildParams,
	RiverBatchFlushParams,
	RiverData,
	RiverMapSegment,
	RiverSegmentInput,
	RiverStyle,
} from "@/ui/genesis/renderer/types"

const RIVER_STYLE = {
	color: 0x168bea,
	minWidth: 0.5,
	maxWidth: 1.25,
	binStep: 0.05,
	minOpacity: 0.85,
	maxOpacity: 1,
}

// "By regime": blue solid permanent, purple solid with a flood season, cyan dashed seasonal, brown dotted dry most of
// the year. Dash lengths are in globe radii (one radius is the planet's), so a seasonal dash is about 40 km on an
// Earth-sized world
const REGIME_STYLES: Record<RiverRegime, RiverStyle> = {
	permanent: { color: RIVER_STYLE.color, dash: null },
	flood: { color: 0x8b5cf6, dash: null },
	seasonal: { color: 0x22c5d8, dash: { dashSize: 0.006, gapSize: 0.004 } },
	dry: { color: 0xa0703c, dash: { dashSize: 0.0015, gapSize: 0.004 } },
}

function riverStyle(regime: number): RiverStyle {
	const kind = RIVER_REGIME.of(regime)
	return kind ? REGIME_STYLES[kind] : REGIME_STYLES.permanent
}

function createRiverBatcher(rivers: RiverData) {
	const { minWidth, maxWidth, binStep } = RIVER_STYLE
	const logMin = Math.log(1 + rivers.minFlow)
	const logMax = Math.log(1 + rivers.maxFlow)
	const logRange = logMax - logMin || 1
	const batches = new Map<string, RiverBatch>()

	function flowToWidth(flow: number) {
		const t = Math.max(0, (Math.log(1 + flow) - logMin) / logRange)
		return minWidth + (maxWidth - minWidth) * t
	}

	const toBin = (lineWidth: number) =>
		Math.max(
			minWidth,
			Math.min(maxWidth, Math.round(lineWidth / binStep) * binStep),
		)

	const styleOf = (regime: number) => (rivers.byRegime ? regime : 0)

	function flush({
		positions,
		start,
		end,
		width,
		regime,
	}: RiverBatchFlushParams) {
		if (end <= start) return
		const key = `${width}|${regime}`
		let batch = batches.get(key)
		if (!batch) {
			batch = { width, regime, positions: [] }
			batches.set(key, batch)
		}
		for (let index = start; index < end; index++) {
			const a = positions[index]
			const b = positions[index + 1]
			batch.positions.push(a[0], a[1], a[2], b[0], b[1], b[2])
		}
	}

	function append(input: RiverSegmentInput) {
		const { positions, flows, regimes } = input
		if (positions.length < 2) return
		let segmentStart = 0
		let currentBin = toBin(flowToWidth(flows[0]))
		let currentRegime = styleOf(regimes[0])
		for (let index = 1; index < positions.length; index++) {
			const nextBin = toBin(flowToWidth(flows[index]))
			const nextRegime = styleOf(regimes[index])
			if (nextBin !== currentBin || nextRegime !== currentRegime) {
				flush({
					...input,
					start: segmentStart,
					end: index,
					width: currentBin,
					regime: currentRegime,
				})
				segmentStart = index
				currentBin = nextBin
				currentRegime = nextRegime
			}
		}
		flush({
			...input,
			start: segmentStart,
			end: positions.length - 1,
			width: currentBin,
			regime: currentRegime,
		})
	}

	function build({ canvas, materials }: RiverBatcherBuildParams) {
		const group = new THREE.Group()
		const width = canvas.clientWidth || 1
		const height = canvas.clientHeight || 1
		for (const batch of batches.values()) {
			if (batch.positions.length < 6) continue
			const t = (batch.width - minWidth) / (maxWidth - minWidth)
			const style = riverStyle(batch.regime)
			const material = new LineMaterial({
				color: style.color,
				opacity:
					RIVER_STYLE.minOpacity +
					t * (RIVER_STYLE.maxOpacity - RIVER_STYLE.minOpacity),
				linewidth: batch.width,
				transparent: true,
				depthWrite: false,
				worldUnits: false,
				dashed: style.dash !== null,
				dashSize: style.dash?.dashSize ?? 1,
				gapSize: style.dash?.gapSize ?? 1,
			})
			material.userData.baseWidth = batch.width
			material.resolution.set(width, height)
			materials.push(material)

			const geometry = new LineSegmentsGeometry()
			geometry.setPositions(batch.positions)
			const line = new LineSegments2(geometry, material)
			line.computeLineDistances()
			group.add(line)
		}
		return group
	}

	return { append, build }
}

function buildRiverGroup(
	rivers: RiverData,
	canvas: HTMLCanvasElement,
	riverMaterials: LineMaterial[],
	toUnitPosition: (lonDeg: number, latDeg: number) => [number, number, number],
	elevToRadius: (elev: number) => number,
) {
	const batcher = createRiverBatcher(rivers)

	for (const polyline of rivers.lines) {
		if (polyline.length < 2) continue
		const flowValues = polyline.map(([, , flow]) => flow)
		const elevValues = polyline.map(([, , , elev]) => elev)
		const regimeValues = polyline.map(([, , , , regime]) => regime)
		let positions: [number, number, number][]
		let smoothFlows: number[]
		let smoothRegimes: number[]

		if (polyline.length >= 3) {
			// Elevation is interpolated linearly across the original (un-
			// smoothed) control points -- same technique as smoothFlows below
			// -- rather than being baked into the 3D points before splining.
			// A Catmull-Rom curve through fully-elevated points can overshoot
			// past its control points' heights on tight bends, which floated
			// rivers above the actual (lower, triangle-averaged) terrain
			// surface between region centers once elevation was toggled on.
			// Splining only the on-sphere shape and interpolating height
			// separately keeps every point's radius within [min, max] of its
			// two neighboring control points -- it can't overshoot.
			const controlPoints = polyline.map(([lon, lat]) => {
				const [x, y, z] = toUnitPosition(lon, lat)
				return new THREE.Vector3(x, y, z)
			})
			const curve = new THREE.CatmullRomCurve3(
				controlPoints,
				false,
				"catmullrom",
				0.5,
			)
			const smoothPointCount = polyline.length * 3
			const smoothed = curve.getPoints(smoothPointCount)
			positions = smoothed.map((point, index) => {
				const t = index / smoothPointCount
				const step = t * (polyline.length - 1)
				const lower = Math.floor(step)
				const upper = Math.min(lower + 1, polyline.length - 1)
				const elev =
					elevValues[lower] +
					(elevValues[upper] - elevValues[lower]) * (step - lower)
				const radius = elevToRadius(elev)
				const length =
					Math.sqrt(
						point.x * point.x + point.y * point.y + point.z * point.z,
					) || 1
				return [
					(point.x / length) * radius,
					(point.y / length) * radius,
					(point.z / length) * radius,
				]
			})
			smoothFlows = smoothed.map((_, index) => {
				const t = index / smoothPointCount
				const step = t * (polyline.length - 1)
				const lower = Math.floor(step)
				const upper = Math.min(lower + 1, polyline.length - 1)
				return (
					flowValues[lower] +
					(flowValues[upper] - flowValues[lower]) * (step - lower)
				)
			})
			smoothRegimes = smoothed.map(
				(_, index) =>
					regimeValues[
						Math.round((index / smoothPointCount) * (polyline.length - 1))
					],
			)
		} else {
			positions = polyline.map(([lon, lat, , elev]) => {
				const [x, y, z] = toUnitPosition(lon, lat)
				const radius = elevToRadius(elev)
				return [x * radius, y * radius, z * radius]
			})
			smoothFlows = flowValues
			smoothRegimes = regimeValues
		}

		batcher.append({
			positions,
			flows: smoothFlows,
			regimes: smoothRegimes,
		})
	}

	return batcher.build({ canvas, materials: riverMaterials })
}

export function buildGlobeRivers(
	rivers: RiverData,
	canvas: HTMLCanvasElement,
	riverMaterials: LineMaterial[],
	globeRiverMaterials: LineMaterial[],
	riversVisible: boolean,
	viewMode: GenesisViewMode,
	elevationVisible: boolean,
) {
	const lift = elevationVisible ? 0.003 : 0.0015
	const group = buildRiverGroup(
		rivers,
		canvas,
		globeRiverMaterials,
		(lonDeg, latDeg) => {
			const lon = THREE.MathUtils.degToRad(lonDeg)
			const lat = THREE.MathUtils.degToRad(latDeg)
			const cosLat = Math.cos(lat)
			return [cosLat * Math.cos(lon), cosLat * Math.sin(lon), Math.sin(lat)]
		},
		(elev) => {
			const elevationFactor = elevationVisible
				? elev > 0
					? elev * TERRAIN_ELEVATION_SCALE
					: elev * TERRAIN_ELEVATION_SCALE * 0.3
				: 0
			return 1 + elevationFactor + lift
		},
	)
	group.visible = riversVisible && viewMode === "globe"
	for (const mat of globeRiverMaterials) riverMaterials.push(mat)
	return group
}

export function buildMapRivers(
	rivers: RiverData,
	canvas: HTMLCanvasElement,
	riverMaterials: LineMaterial[],
	mapRiverMaterials: LineMaterial[],
	centerLongitudeDeg: number,
	projectionLatitudeDeg: number,
	riversVisible: boolean,
	viewMode: GenesisViewMode,
) {
	const projection = createMapProjection(
		centerLongitudeDeg,
		projectionLatitudeDeg,
	)
	const batcher = createRiverBatcher(rivers)
	const MAP_LON_SEAM_THRESHOLD = 2

	function splitMapPoints({
		points,
		flows,
		regimes,
	}: RiverMapSegment): RiverMapSegment[] {
		if (points.length < 2)
			return points.length === 0 ? [] : [{ points, flows, regimes }]
		const segments: RiverMapSegment[] = [
			{ points: [points[0]], flows: [flows[0]], regimes: [regimes[0]] },
		]
		for (let i = 1; i < points.length; i++) {
			const current = points[i]
			const previous = points[i - 1]
			if (Math.abs(current[0] - previous[0]) > MAP_LON_SEAM_THRESHOLD) {
				segments.push({
					points: [current],
					flows: [flows[i]],
					regimes: [regimes[i]],
				})
				continue
			}
			const last = segments[segments.length - 1]
			last.points.push(current)
			last.flows.push(flows[i])
			last.regimes.push(regimes[i])
		}
		return segments.filter((s) => s.points.length >= 2)
	}

	for (const polyline of rivers.lines) {
		if (polyline.length < 2) continue
		const flowValues = polyline.map(([, , flow]) => flow)
		const regimeValues = polyline.map(([, , , , regime]) => regime)

		const lonLatPoints: [number, number, number][] = polyline.map(
			([lon, lat]) => {
				const [x, y] = projection.projectDegrees(lon, lat, 0.003)
				return [x, y, 0.003]
			},
		)

		const segments = splitMapPoints({
			points: lonLatPoints,
			flows: flowValues,
			regimes: regimeValues,
		})

		for (const segment of segments) {
			if (segment.points.length >= 3) {
				const controlPoints = segment.points.map(
					([x, y, z]) => new THREE.Vector3(x, y, z),
				)
				const curve = new THREE.CatmullRomCurve3(
					controlPoints,
					false,
					"catmullrom",
					0.5,
				)
				const smoothPointCount = segment.points.length * 3
				const smoothed = curve.getPoints(smoothPointCount)
				const smoothPositions = smoothed.map(
					(p) => [p.x, p.y, p.z] as [number, number, number],
				)
				const smoothFlows = smoothed.map((_, index) => {
					const t = index / smoothPointCount
					const step = t * (segment.points.length - 1)
					const lower = Math.floor(step)
					const upper = Math.min(lower + 1, segment.points.length - 1)
					return (
						segment.flows[lower] +
						(segment.flows[upper] - segment.flows[lower]) * (step - lower)
					)
				})
				const smoothRegimes = smoothed.map(
					(_, index) =>
						segment.regimes[
							Math.round(
								(index / smoothPointCount) * (segment.points.length - 1),
							)
						],
				)
				batcher.append({
					positions: smoothPositions,
					flows: smoothFlows,
					regimes: smoothRegimes,
				})
			} else {
				batcher.append({
					positions: segment.points,
					flows: segment.flows,
					regimes: segment.regimes,
				})
			}
		}
	}

	const group = batcher.build({ canvas, materials: mapRiverMaterials })
	group.visible = riversVisible && viewMode === "map"
	for (const mat of mapRiverMaterials) riverMaterials.push(mat)
	return group
}

// sine of the arrowhead half-angle (~30°)
