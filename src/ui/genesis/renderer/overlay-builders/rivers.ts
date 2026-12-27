import * as THREE from "three"
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js"
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js"
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js"
import { RIVER_REGIME } from "@/model/geography/terrain/rivers/regime"
import type { RiverRegime } from "@/model/geography/terrain/rivers/regime/types"
import { createMapProjection } from "@/ui/genesis/renderer/map-projection"
import { TERRAIN_ELEVATION_SCALE } from "@/ui/genesis/renderer/overlay-builders/shared"
import { RIVER_COURSE } from "@/ui/genesis/renderer/river-course"
import type { RiverCourse } from "@/ui/genesis/renderer/river-course/types"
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

// The globe and the map are rebuilt far more often than a world's rivers change
const tracedCourses = new WeakMap<RiverData["lines"], RiverCourse[]>()

function coursesOf(rivers: RiverData): RiverCourse[] {
	let courses = tracedCourses.get(rivers.lines)
	if (!courses) {
		courses = RIVER_COURSE.trace(rivers)
		tracedCourses.set(rivers.lines, courses)
	}
	return courses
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
	const batcher = createRiverBatcher(rivers)
	for (const { points, flows, elevations, regimes } of coursesOf(rivers))
		batcher.append({
			positions: points.map(([x, y, z], index) => {
				const elev = elevations[index]
				const elevationFactor = elevationVisible
					? elev > 0
						? elev * TERRAIN_ELEVATION_SCALE
						: elev * TERRAIN_ELEVATION_SCALE * 0.3
					: 0
				const radius = 1 + elevationFactor + lift
				return [x * radius, y * radius, z * radius]
			}),
			flows,
			regimes,
		})
	const group = batcher.build({ canvas, materials: globeRiverMaterials })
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

	for (const { points, flows, regimes } of coursesOf(rivers)) {
		const segments = splitMapPoints({
			points: points.map(([x, y, z]) => {
				const { lon, lat } = projection.projectCartesian(x, y, z)
				return [...projection.projectRadians(lon, lat, 0.003)]
			}),
			flows,
			regimes,
		})
		for (const segment of segments)
			batcher.append({
				positions: segment.points,
				flows: segment.flows,
				regimes: segment.regimes,
			})
	}

	const group = batcher.build({ canvas, materials: mapRiverMaterials })
	group.visible = riversVisible && viewMode === "map"
	for (const mat of mapRiverMaterials) riverMaterials.push(mat)
	return group
}

// sine of the arrowhead half-angle (~30°)
