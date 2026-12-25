import * as THREE from "three"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { uiCoastWaves as style } from "@/ui/components/tokens"
import type {
	ArcParams,
	AttachShoreDistanceParams,
	CoastWaveUniforms,
	LevelStrokesParams,
	SetCoastWavesVisibleParams,
	ShoreDistances,
	WavePixelParams,
} from "@/ui/genesis/renderer/coast-waves/types"
import { MAP_UNITS_PER_RADIAN } from "@/ui/genesis/renderer/map-projection"
import { worldPerPixel } from "@/ui/genesis/renderer/world-per-pixel"

const ATTRIBUTE = "shoreDistance"
const FAR = 1000
// Radians; wider than the band of waves on a small window showing the whole world
const MAX_REACH = 0.3

// Sine of how far the rows' axis may lean towards the viewer
const MAX_TILT = 0.6

const glsl = (value: number) => value.toFixed(5)
const ink = new THREE.Color(style.color)

const VERTEX_DECLARATIONS = `
attribute float ${ATTRIBUTE};
varying float vShoreDistance;
`

/**
 * Strokes lie on level rows: latitude on the flat map, and level with the screen on the globe. Rows are fixed to the map and their spacing changes in steps as the view zooms, so
 * strokes keep nearly the same size on screen without sliding.
 */
const FRAGMENT_DECLARATIONS = `
varying float vShoreDistance;
uniform float uWavePixel;
uniform mat3 uWaveFrame;
float waveHash(float row, float cell, float salt) {
	vec3 p = fract(vec3(row, cell, salt) * vec3(0.1031, 0.1030, 0.0973));
	p += dot(p, p.yxz + 33.33);
	return fract((p.x + p.y) * p.z);
}
float coastWaves(vec2 page, float convergence) {
	float aa = max(fwidth(page.y), 1e-7);
	if (uWavePixel <= 0.0) return 0.0;
	float px = exp2(0.5 * floor(2.0 * log2(uWavePixel) + 0.5));
	if (vShoreDistance > ${glsl(style.reachPx[1])} * px) return 0.0;
	float height = ${glsl(style.rowPx)} * px;
	float row = floor(page.y / height);
	float span = ${glsl(style.strokePx)} * px;
	float x = page.x * mix(1.0, cos(row * height), convergence) / span + waveHash(row, 0.0, 1.0);
	float cell = floor(x);
	float along = x - cell;
	if (waveHash(row, cell, 2.0) < ${glsl(style.missing)}) return 0.0;
	float start = 0.04 + 0.2 * waveHash(row, cell, 3.0);
	float end = 0.98 - 0.2 * waveHash(row, cell, 4.0);
	float bend = sin(6.2832 * (along * 1.2 + waveHash(row, cell, 5.0)));
	float tilt = (along - 0.5) * (waveHash(row, cell, 6.0) - 0.5) * 2.0;
	float line = height * (row + 0.5 + ${glsl(style.wobble)} * (0.6 * bend + tilt));
	// Neighbouring rows share part of their reach, so strokes end in ragged stacks.
	float stack = waveHash(floor(row / 4.0), floor(page.x / span), 7.0);
	float reach = px * mix(${glsl(style.reachPx[0])}, ${glsl(style.reachPx[1])}, 0.55 * stack + 0.45 * waveHash(row, cell, 8.0));
	float body = smoothstep(start, start + 0.08, along) * (1.0 - smoothstep(end - 0.22, end, along));
	body *= smoothstep(${glsl(style.gapPx)} * px, ${glsl(style.gapPx + 1)} * px, vShoreDistance);
	body *= 1.0 - smoothstep(0.7 * reach, reach, vShoreDistance);
	float width = ${glsl(style.widthPx)} * px * body * (0.75 + 0.5 * waveHash(row, cell, 9.0));
	float coverage = clamp((0.5 * width - abs(page.y - line)) / aa + 0.5, 0.0, 1.0);
	return ${glsl(style.ink)} * coverage * min(1.0, width / aa);
}
vec3 withMapCoastWaves(vec3 color, vec2 position) {
	return mix(color, vec3(${ink.toArray().map(glsl).join(", ")}), coastWaves(position / ${glsl(MAP_UNITS_PER_RADIAN)}, 0.0));
}
vec3 withGlobeCoastWaves(vec3 color, vec3 globePoint) {
	vec3 point = uWaveFrame * globePoint;
	vec2 page = vec2(atan(point.y, point.x), asin(clamp(point.z, -1.0, 1.0)));
	return mix(color, vec3(${ink.toArray().map(glsl).join(", ")}), coastWaves(page, 1.0));
}
`

const arc = ({ a, i, b, j }: ArcParams) =>
	Math.hypot(
		a[3 * i] - b[3 * j],
		a[3 * i + 1] - b[3 * j + 1],
		a[3 * i + 2] - b[3 * j + 2],
	)

const known = new WeakMap<SerializedGenesisWorld, ShoreDistances>()

/** Hands each sea region the nearest coast point its neighbours know, working outwards from the coast. */
function shoreDistances(world: SerializedGenesisWorld): ShoreDistances {
	const cached = known.get(world)
	if (cached) return cached
	const { mesh, isLand } = world
	const { numRegions, numTriangles, numSides, r_xyz, t_xyz } = mesh
	const regions = new Float32Array(numRegions).fill(FAR)
	const triangles = new Float32Array(numTriangles).fill(FAR)
	const nearest = new Int32Array(numRegions).fill(-1)
	const offer = (region: number, coast: number) => {
		// Rounded like the stored value; otherwise the same offer keeps winning by a rounding error.
		const distance = Math.fround(
			arc({ a: r_xyz, i: region, b: t_xyz, j: coast }),
		)
		if (distance >= regions[region] || distance > MAX_REACH) return false
		regions[region] = distance
		nearest[region] = coast
		return true
	}
	let edge = new Set<number>()
	for (let side = 0; side < numSides; side++) {
		const sea = mesh.s_begin_r[side]
		if (isLand[sea] || !isLand[mesh.s_end_r[side]]) continue
		for (const coast of [mesh.s_inner_t[side], mesh.s_outer_t[side]]) {
			if (coast < 0) continue
			triangles[coast] = 0
			if (offer(sea, coast)) edge.add(sea)
		}
	}
	while (edge.size > 0) {
		const next = new Set<number>()
		for (const region of edge)
			for (
				let k = mesh.adjOffset[region];
				k < mesh.adjOffset[region + 1];
				k++
			) {
				const neighbor = mesh.adjList[k]
				if (!isLand[neighbor] && offer(neighbor, nearest[region]))
					next.add(neighbor)
			}
		edge = next
	}
	for (let side = 0; side < numSides; side++) {
		const coast = nearest[mesh.s_begin_r[side]]
		const triangle = mesh.s_inner_t[side]
		if (coast < 0 || triangle < 0) continue
		triangles[triangle] = Math.min(
			triangles[triangle],
			arc({ a: t_xyz, i: triangle, b: t_xyz, j: coast }),
		)
	}
	const result = { regions, triangles }
	known.set(world, result)
	return result
}

function attachShoreDistance({
	mesh: { geometry, userData },
	world,
}: AttachShoreDistanceParams): void {
	const { regions, triangles } = shoreDistances(world)
	const { s_begin_r, s_inner_t, s_outer_t, r_xyz } = world.mesh
	const faceSides: Int32Array = userData.faceSides
	const position = geometry.getAttribute("position")
	const flat = geometry.hasAttribute("lonLat")
	const values = new Float32Array(faceSides.length * 3).fill(FAR)
	const corner = new THREE.Vector3()
	const center = new THREE.Vector3()
	faceSides.forEach((side, face) => {
		const region = s_begin_r[side]
		if (regions[region] === FAR) return
		// Map faces end on the region's centre. Globe faces hold it second or third, depending on their winding.
		let centerCorner = 2
		if (!flat) {
			center.fromArray(r_xyz, 3 * region)
			const gaps = [1, 2].map((k) =>
				corner
					.fromBufferAttribute(position, 3 * face + k)
					.normalize()
					.distanceToSquared(center),
			)
			centerCorner = gaps[0] < gaps[1] ? 1 : 2
		}
		values[3 * face] = triangles[s_inner_t[side]]
		values[3 * face + centerCorner] = regions[region]
		values[3 * face + 3 - centerCorner] = triangles[s_outer_t[side]]
	})
	geometry.setAttribute(ATTRIBUTE, new THREE.BufferAttribute(values, 1))
}

function uniforms(material: THREE.Material): CoastWaveUniforms {
	material.userData.coastWaves ??= {
		pixel: { value: 0 },
		frame: { value: new THREE.Matrix3() },
	}
	return material.userData.coastWaves
}

/** Lays the rows out again only once the globe has turned far enough, so strokes hold still while it is dragged. */
function levelStrokes({ frame, object, camera }: LevelStrokesParams): void {
	const toGlobe = object.matrixWorld
		.clone()
		.invert()
		.multiply(camera.matrixWorld)
	const right = new THREE.Vector3()
	const up = new THREE.Vector3()
	const toward = new THREE.Vector3()
	toGlobe.extractBasis(right, up, toward)
	const [a, b, c] = [0, 1, 2].map((row) => frame.elements[2 + 3 * row])
	const axis = new THREE.Vector3(a, b, c)
	const level =
		axis.dot(up) > 0 &&
		Math.abs(axis.dot(right)) < style.maxRoll &&
		Math.abs(axis.dot(toward)) < MAX_TILT
	if (level) return
	frame.set(...toward.toArray(), ...right.toArray(), ...up.toArray())
}

/**
 * Close up, strokes grow at half the pace of the coast, so they neither shrink beside it nor swamp it. Exports always show
 * the whole world, so there strokes keep their size beside the other icons.
 */
function wavePixel({
	renderer,
	camera,
	worldPerRadian,
}: WavePixelParams): number {
	const natural = worldPerPixel({ renderer, camera }) / worldPerRadian
	if (renderer.getRenderTarget()) return natural
	const growth = Math.sqrt(style.growthStart / natural)
	return natural * THREE.MathUtils.clamp(growth, 1, style.maxGrowth)
}

function setVisible({
	mesh,
	world,
	worldPerRadian,
	visible,
}: SetCoastWavesVisibleParams): void {
	if (Array.isArray(mesh.material)) return
	const { pixel, frame } = uniforms(mesh.material)
	const flat = mesh.geometry.hasAttribute("lonLat")
	pixel.value = 0
	if (visible && !mesh.geometry.hasAttribute(ATTRIBUTE))
		attachShoreDistance({ mesh, world })
	// The map's repeats are drawn separately and may be on screen when the map itself is not.
	mesh.traverse((object) => {
		object.onBeforeRender = (renderer, _scene, camera) => {
			if (!visible) return
			pixel.value = wavePixel({ renderer, camera, worldPerRadian })
			if (!flat) levelStrokes({ frame: frame.value, object, camera })
		}
	})
}

export const COAST_WAVES = {
	vertexDeclarations: VERTEX_DECLARATIONS,
	fragmentDeclarations: FRAGMENT_DECLARATIONS,
	uniforms,
	setVisible,
}
