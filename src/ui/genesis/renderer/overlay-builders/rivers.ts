import * as THREE from "three"
import { RIVER_REGIME } from "@/model/geography/terrain/rivers/regime"
import type { RiverRegime } from "@/model/geography/terrain/rivers/regime/types"
import { createMapProjection } from "@/ui/genesis/renderer/map-projection"
import { TERRAIN_ELEVATION_SCALE } from "@/ui/genesis/renderer/overlay-builders/shared"
import { RIVER_MOUTHS } from "@/ui/genesis/renderer/river-mouths"
import type { OpenStrand } from "@/ui/genesis/renderer/river-mouths/types"
import type {
	BuildGlobeRiversParams,
	BuildMapRiversParams,
	GroundHeightsParams,
	RiverData,
	RiverMeshParams,
	RiverRibbonParams,
	RiverStyle,
	StrandsParams,
} from "@/ui/genesis/renderer/types"

const WATER_COLOR = 0x3aa5ea
const SAND_COLOR = 0xf3e7d0
// Narrowest a river is drawn, in screen pixels, from the smallest to the largest. Closer in, its own width takes over
const MIN_PIXELS = { min: 0.6, max: 1.4 }
// Sand beside smaller rivers would be under a pixel wide at the closest zoom
const SAND_MIN_SIZE = 0.2
const MAP_HEIGHT = 0.003
const MAP_SEAM_THRESHOLD = 2
const MAP_REPEAT_WIDTH = 4

// "By regime": blue solid permanent, purple solid with a flood season, cyan dashed seasonal, brown dotted dry most of
// the year. Dash lengths are in globe radii (one radius is the planet's), so a seasonal dash is about 40 km on an
// Earth-sized world
const REGIME_STYLES: Record<RiverRegime, RiverStyle> = {
	permanent: { color: WATER_COLOR, dash: null },
	flood: { color: 0x8b5cf6, dash: null },
	seasonal: { color: 0x22c5d8, dash: { dashSize: 0.006, gapSize: 0.004 } },
	dry: { color: 0xa0703c, dash: { dashSize: 0.0015, gapSize: 0.004 } },
}

// A river is a strip of water with its own width on the ground. The shader widens it where that would be thinner than
// its least width on screen, so it still reads from far away
const VERTEX_SHADER = /* glsl */ `
	#include <common>
	#include <logdepthbuf_pars_vertex>
	attribute vec3 edge;
	attribute float minPixels;
	attribute vec4 tint;
	attribute float side;
	attribute vec3 dash;
	uniform float viewportHeight;
	uniform float pixelScale;
	varying vec4 vTint;
	varying float vSide;
	varying vec3 vDash;
	void main() {
		vTint = tint;
		vSide = side;
		vDash = dash;
		vec4 center = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
		float worldPerPixel = 2.0 * center.w / (projectionMatrix[1][1] * viewportHeight);
		float reach = length(edge);
		float widened = max(reach, 0.5 * minPixels * pixelScale * worldPerPixel);
		vec3 offset = reach > 0.0 ? edge / reach * widened : vec3(0.0);
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position + offset, 1.0);
		#include <logdepthbuf_vertex>
	}
`
const FRAGMENT_SHADER = /* glsl */ `
	#include <common>
	#include <logdepthbuf_pars_fragment>
	varying vec4 vTint;
	varying float vSide;
	varying vec3 vDash;
	void main() {
		#include <logdepthbuf_fragment>
		if (vDash.z > 0.0 && mod(vDash.x, vDash.y + vDash.z) > vDash.y) discard;
		// The sides of a river fade into a lake or the sea before its middle, which rounds the mouth
		float opacity = vTint.a - (1.0 - vTint.a) * 1.5 * vSide * vSide;
		gl_FragColor = vec4(vTint.rgb, clamp(opacity, 0.0, 1.0));
		#include <colorspace_fragment>
	}
`

function riverStyle(regime: number): RiverStyle {
	const kind = RIVER_REGIME.of(regime)
	return kind ? REGIME_STYLES[kind] : REGIME_STYLES.permanent
}

// The globe and the map are rebuilt far more often than a world's rivers change
const tracedStrands = new WeakMap<RiverData["lines"], OpenStrand[]>()

function strandsOf({ rivers, world }: StrandsParams): OpenStrand[] {
	let strands = tracedStrands.get(rivers.lines)
	if (!strands) {
		strands = RIVER_MOUTHS.trace({ rivers, ground: world })
		tracedStrands.set(rivers.lines, strands)
	}
	return strands
}

// The ground is a triangle between three region centres, and a bend can swing over ground higher than the river's own
// regions. Weighing the three nearest regions by closeness keeps the water on top of it
function groundHeights({ strand, world }: GroundHeightsParams): number[] {
	const { r_xyz, adjOffset, adjList } = world.mesh
	return strand.points.map((point, i) => {
		const region = strand.regions[i]
		const near = [
			region,
			...adjList.subarray(adjOffset[region], adjOffset[region + 1]),
		]
			.map((corner) => ({
				corner,
				distance: Math.hypot(
					r_xyz[3 * corner] - point[0],
					r_xyz[3 * corner + 1] - point[1],
					r_xyz[3 * corner + 2] - point[2],
				),
			}))
			.sort((a, b) => a.distance - b.distance)
		let total = 0
		let height = 0
		for (const { corner, distance } of near.slice(0, 3)) {
			const weight = 1 / (distance + 1e-9)
			total += weight
			height += weight * world.elevation[corner]
		}
		return height / total
	})
}

function buildRiverMesh({
	rivers,
	world,
	ink,
	canvas,
	heightsOf,
	place,
}: RiverMeshParams): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
	const strands = strandsOf({ rivers, world })
	const showsSand = ink === null && !rivers.byRegime
	const sandy = showsSand
		? strands.filter(({ sizes }) => sizes.some((size) => size >= SAND_MIN_SIZE))
		: []
	const total =
		2 *
		[...sandy, ...strands].reduce((sum, { points }) => sum + points.length, 0)
	const positions = new Float32Array(3 * total)
	const edges = new Float32Array(3 * total)
	const minPixels = new Float32Array(total)
	const tints = new Float32Array(4 * total)
	const sides = new Float32Array(total)
	const dashes = new Float32Array(3 * total)
	const indices = new Uint32Array(3 * total)
	let vertex = 0
	let indexed = 0

	const colors = new Map<RiverStyle, THREE.Color>()
	function colorOf(style: RiverStyle) {
		let color = colors.get(style)
		if (!color) {
			color = new THREE.Color(style.color)
			colors.set(style, color)
		}
		return color
	}

	function appendRibbon({
		strand,
		left,
		right,
		opacities,
		pixelsOf,
		styleOf,
	}: RiverRibbonParams) {
		const { points, across } = strand
		const heights = heightsOf(strand)
		let distance = 0
		let previousX = 0
		points.forEach((point, i) => {
			const elevation = heights[i]
			const center = place({ point, elevation })
			const style = styleOf(i)
			const color = colorOf(style)
			if (i) {
				const [a, b] = [points[i - 1], point]
				distance += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
			}
			for (const reach of [left[i], -right[i]]) {
				const side = place({
					point: [
						point[0] + across[i][0] * reach,
						point[1] + across[i][1] * reach,
						point[2] + across[i][2] * reach,
					],
					elevation,
				})
				const dx = side[0] - center[0]
				const wrapped =
					Math.abs(dx) > MAP_SEAM_THRESHOLD
						? dx - Math.sign(dx) * MAP_REPEAT_WIDTH
						: dx
				positions.set(center, 3 * vertex)
				edges[3 * vertex] = wrapped
				edges[3 * vertex + 1] = side[1] - center[1]
				edges[3 * vertex + 2] = side[2] - center[2]
				minPixels[vertex] = pixelsOf(i)
				sides[vertex] = vertex % 2 ? -1 : 1
				color.toArray(tints, 4 * vertex)
				tints[4 * vertex + 3] = opacities[i]
				dashes[3 * vertex] = distance
				dashes[3 * vertex + 1] = style.dash?.dashSize ?? 0
				dashes[3 * vertex + 2] = style.dash?.gapSize ?? 0
				vertex++
			}
			if (i && Math.abs(center[0] - previousX) <= MAP_SEAM_THRESHOLD)
				for (const back of [4, 3, 2, 2, 3, 1])
					indices[indexed++] = vertex - back
			previousX = center[0]
		})
	}

	const sand: RiverStyle = { color: SAND_COLOR, dash: null }
	for (const strand of sandy)
		appendRibbon({
			strand,
			left: strand.sandLeft,
			right: strand.sandRight,
			opacities: strand.sandOpacities,
			pixelsOf: () => 0,
			styleOf: () => sand,
		})
	const water: RiverStyle = { color: ink ?? WATER_COLOR, dash: null }
	for (const strand of strands)
		appendRibbon({
			strand,
			left: strand.halfWidths,
			right: strand.halfWidths,
			opacities: strand.opacities,
			pixelsOf: (i) =>
				MIN_PIXELS.min + (MIN_PIXELS.max - MIN_PIXELS.min) * strand.sizes[i],
			styleOf: (i) => (rivers.byRegime ? riverStyle(strand.regimes[i]) : water),
		})

	const geometry = new THREE.BufferGeometry()
	const attribute = (values: Float32Array, size: number) =>
		new THREE.BufferAttribute(values, size)
	geometry.setAttribute("position", attribute(positions, 3))
	geometry.setAttribute("edge", attribute(edges, 3))
	geometry.setAttribute("minPixels", attribute(minPixels, 1))
	geometry.setAttribute("tint", attribute(tints, 4))
	geometry.setAttribute("side", attribute(sides, 1))
	geometry.setAttribute("dash", attribute(dashes, 3))
	geometry.setIndex(new THREE.BufferAttribute(indices.subarray(0, indexed), 1))
	const material = new THREE.ShaderMaterial({
		vertexShader: VERTEX_SHADER,
		fragmentShader: FRAGMENT_SHADER,
		uniforms: {
			viewportHeight: { value: canvas.clientHeight || 1 },
			pixelScale: { value: 1 },
		},
		transparent: true,
		depthWrite: false,
		side: THREE.DoubleSide,
	})
	return new THREE.Mesh(geometry, material)
}

export function buildGlobeRivers({
	elevationVisible,
	...params
}: BuildGlobeRiversParams) {
	const heights = new Map<OpenStrand, number[]>()
	const lift = elevationVisible ? 0.003 : 0.0015
	return buildRiverMesh({
		...params,
		heightsOf: (strand) => {
			if (!elevationVisible) return strand.elevations
			let ground = heights.get(strand)
			if (!ground) {
				ground = groundHeights({ strand, world: params.world })
				heights.set(strand, ground)
			}
			return ground
		},
		place: ({ point: [x, y, z], elevation }) => {
			const relief = elevationVisible
				? elevation * TERRAIN_ELEVATION_SCALE * (elevation > 0 ? 1 : 0.3)
				: 0
			const radius = 1 + relief + lift
			return [x * radius, y * radius, z * radius]
		},
	})
}

export function buildMapRivers({
	centerLongitudeDeg,
	projectionLatitudeDeg,
	...params
}: BuildMapRiversParams) {
	const projection = createMapProjection(
		centerLongitudeDeg,
		projectionLatitudeDeg,
	)
	return buildRiverMesh({
		...params,
		heightsOf: ({ elevations }) => elevations,
		place: ({ point: [x, y, z] }) => {
			const { lon, lat } = projection.projectCartesian(x, y, z)
			return [...projection.projectRadians(lon, lat, MAP_HEIGHT)]
		},
	})
}
