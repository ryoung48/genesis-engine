import * as THREE from "three"
import { MESH } from "@/model/mesh"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { uiParchment, uiTerrainIcons } from "@/ui/components/tokens"
import { addMapSlideClones } from "@/ui/genesis/renderer/map-export"
import {
	createMapProjection,
	MAP_UNITS_PER_RADIAN,
} from "@/ui/genesis/renderer/map-projection"
import { strandsOf } from "@/ui/genesis/renderer/overlay-builders/rivers"
import { HOUSE_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs"
import { SPRAWL_LAYOUT } from "@/ui/genesis/renderer/settlement-sprawl/layout"
import type {
	AddSprawlParams,
	HouseGeometryParams,
	KnownLayouts,
	PlacedSprawl,
	PlacedWall,
	PlaceParams,
	SprawlGeometryParams,
	SprawlGround,
	StretchDistanceParams,
	WaterStretch,
} from "@/ui/genesis/renderer/settlement-sprawl/types"
import { TERRAIN_ELEVATION_SCALE } from "@/ui/genesis/renderer/terrain-geometry"
import { worldPerPixel } from "@/ui/genesis/renderer/world-per-pixel"

const style = uiParchment.sprawl
/** Cell of the grid that finds river water near a house, in radians. */
const RIVER_CELL = 0.01
/** How far a wall stands from the middle of a town, against the radius of its heart. */
const RING_REACH = 1.3

const VERTEX = `
attribute vec3 anchor;
attribute vec2 house;
uniform float houseSize;
uniform float housePx;
uniform float appearPx;
uniform float outskirtsPx;
uniform float tiles;
uniform bool globe;
varying vec2 vUv;
varying float vAlpha;
void main() {
	float from = mix(appearPx, outskirtsPx, house.y);
	vec4 center = modelViewMatrix * vec4(anchor, 1.0);
	float facing = globe
		? dot(normalize(mat3(modelViewMatrix) * anchor), normalize(-center.xyz))
		: 1.0;
	vAlpha = smoothstep(from, from * 1.35, housePx) * smoothstep(0.05, 0.25, facing);
	vUv = vec2((house.x + position.x + 0.5) / tiles, position.y + 0.5);
	vec4 corner = center + vec4(position.xy * houseSize * 1.15, 0.0, 0.0);
	gl_Position = projectionMatrix * corner;
	if (globe) {
		vec4 nearer = projectionMatrix * (corner + vec4(0.0, 0.0, houseSize * 2.0, 0.0));
		gl_Position.z = nearer.z / nearer.w * gl_Position.w;
	}
	if (vAlpha <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`

const FRAGMENT = `
uniform sampler2D atlas;
varying vec2 vUv;
varying float vAlpha;
void main() {
	vec4 texel = texture2D(atlas, vUv);
	if (texel.a < 0.05) discard;
	gl_FragColor = vec4(texel.rgb, texel.a * vAlpha);
	#include <colorspace_fragment>
}`

const WALL_VERTEX = `
attribute vec3 from;
attribute vec3 to;
uniform float houseSize;
uniform float housePx;
uniform float appearPx;
uniform float width;
uniform bool globe;
varying vec2 vAt;
varying float vAlpha;
void main() {
	vec4 a = modelViewMatrix * vec4(from, 1.0);
	vec4 b = modelViewMatrix * vec4(to, 1.0);
	float facing = globe
		? dot(normalize(mat3(modelViewMatrix) * from), normalize(-a.xyz))
		: 1.0;
	vAlpha = smoothstep(appearPx, appearPx * 1.35, housePx) * smoothstep(0.05, 0.25, facing);
	vec2 run = b.xy - a.xy;
	float span = length(run);
	vec2 along = span > 0.0 ? run / span : vec2(1.0, 0.0);
	float half_ = 0.5 * width * houseSize;
	float reach = position.x + 0.5;
	vec4 corner = mix(a, b, reach);
	corner.xy += along * position.x * 2.0 * half_ + vec2(-along.y, along.x) * position.y * 2.0 * half_;
	// Along the wall in wall widths, and across it from one face to the other.
	vAt = vec2((reach * span + position.x * 2.0 * half_) / (2.0 * half_), position.y * 2.0);
	gl_Position = projectionMatrix * corner;
	if (globe) {
		vec4 nearer = projectionMatrix * (corner + vec4(0.0, 0.0, houseSize * 2.0, 0.0));
		gl_Position.z = nearer.z / nearer.w * gl_Position.w;
	}
	if (vAlpha <= 0.0 || (!globe && abs(run.x) > 2.0)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`

const WALL_FRAGMENT = `
uniform vec3 ink;
uniform vec3 paper;
varying vec2 vAt;
varying float vAlpha;
void main() {
	float edge = step(0.55, abs(vAt.y));
	float merlon = step(0.6, fract(vAt.x * 1.2)) * step(0.0, vAt.y);
	gl_FragColor = vec4(mix(paper, ink, max(edge, merlon)), vAlpha);
	#include <colorspace_fragment>
}`

let atlas: THREE.CanvasTexture | undefined
const indexes = new WeakMap<
	Float32Array,
	ReturnType<typeof MESH.buildRegionSpatialIndex>
>()
const waters = new WeakMap<object, Map<string, WaterStretch[]>>()
/** Houses of each town already laid out on the current land, so that a new moment of history costs little. */
const layouts = new WeakMap<Uint8Array, KnownLayouts>()

function cellOf(at: Vec3): [number, number, number] {
	return [
		Math.floor(at[0] / RIVER_CELL),
		Math.floor(at[1] / RIVER_CELL),
		Math.floor(at[2] / RIVER_CELL),
	]
}

/** Stretches of river by grid cell, each filed under both of its ends. */
function waterOf({ world, rivers }: SprawlGround): Map<string, WaterStretch[]> {
	if (!rivers) return new Map()
	const known = waters.get(rivers.lines)
	if (known) return known
	const cells = new Map<string, WaterStretch[]>()
	for (const { points, halfWidths } of strandsOf({ rivers, world }))
		for (let i = 1; i < points.length; i++) {
			const stretch = {
				from: points[i - 1],
				to: points[i],
				half: Math.max(halfWidths[i - 1], halfWidths[i]),
			}
			for (const key of new Set([
				cellOf(stretch.from).join(),
				cellOf(stretch.to).join(),
			])) {
				const cell = cells.get(key) ?? []
				cell.push(stretch)
				cells.set(key, cell)
			}
		}
	waters.set(rivers.lines, cells)
	return cells
}

function distanceToStretch({ at, stretch }: StretchDistanceParams): number {
	const { from, to } = stretch
	const along = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
	const off = [at[0] - from[0], at[1] - from[1], at[2] - from[2]]
	const length = along[0] ** 2 + along[1] ** 2 + along[2] ** 2
	const share = length
		? THREE.MathUtils.clamp(
				(off[0] * along[0] + off[1] * along[1] + off[2] * along[2]) / length,
				0,
				1,
			)
		: 0
	return Math.hypot(
		off[0] - share * along[0],
		off[1] - share * along[1],
		off[2] - share * along[2],
	)
}

/** Height of the ground at a point, or null in the sea, a lake or a river. */
function groundAt(ground: SprawlGround): (at: Vec3) => number | null {
	const { mesh, isLand, elevation } = ground.world
	const index = indexes.get(mesh.r_xyz) ?? MESH.buildRegionSpatialIndex(mesh)
	indexes.set(mesh.r_xyz, index)
	const water = waterOf(ground)
	const clear = style.house * 0.75
	return (at) => {
		const { lonDeg, latDeg } = VEC3.lonLatDeg(at)
		const region = index.nearest(lonDeg, latDeg)
		if (!isLand[region]) return null
		const [x, y, z] = cellOf(at)
		for (let dx = -1; dx <= 1; dx++)
			for (let dy = -1; dy <= 1; dy++)
				for (let dz = -1; dz <= 1; dz++)
					for (const stretch of water.get([x + dx, y + dy, z + dz].join()) ??
						[])
						if (distanceToStretch({ at, stretch }) < stretch.half + clear)
							return null
		return elevation[region]
	}
}

function placed({ group, view, ground }: SprawlGeometryParams): PlacedSprawl {
	const land = ground.world.isLand
	const known: KnownLayouts = layouts.get(land) ?? new Map()
	layouts.set(land, known)
	const test = groundAt(ground)
	const projection =
		view.kind === "map"
			? createMapProjection(view.centerLongitudeDeg, view.projectionLatitudeDeg)
			: null
	const result: PlacedSprawl = { houses: [], walls: [] }
	// The largest towns first: a neighbour whose ring would cross theirs goes without one.
	const markers = group.children
		.filter(
			({ userData }) => userData.sprawlRadius && !userData.settlementWrapOffset,
		)
		.sort(
			(a, b) =>
				(b.userData.settlementPop ?? 0) - (a.userData.settlementPop ?? 0),
		)
	const ringed: { at: Vec3; reach: number }[] = []
	for (const marker of markers) {
		const { userData } = marker
		const at: Vec3 =
			userData.unit ?? marker.position.clone().normalize().toArray()
		const town = {
			at,
			population: userData.settlementPop ?? 0,
			isCapital: Boolean(userData.isCapital),
			walled:
				Boolean(userData.walled) &&
				ringed.every(
					(other) =>
						Math.hypot(
							other.at[0] - at[0],
							other.at[1] - at[1],
							other.at[2] - at[2],
						) >
						other.reach + userData.sprawlRadius * RING_REACH,
				),
			seed: userData.province ?? userData.settlement,
		}
		if (town.walled)
			ringed.push({ at, reach: userData.sprawlRadius * RING_REACH })
		const key = [
			...at,
			town.seed,
			town.isCapital,
			town.walled,
			town.population,
			ground.rivers ? 1 : 0,
		].join()
		const laid = known.get(key) ?? SPRAWL_LAYOUT.layout({ town, ground: test })
		known.set(key, laid)
		const place = ({ at, elevation }: PlaceParams) => {
			if (projection) {
				const { lon, lat } = projection.projectCartesian(...at)
				return projection.projectRadians(lon, lat, marker.position.z)
			}
			const relief =
				view.kind === "globe" && view.raised
					? Math.max(0, elevation) * TERRAIN_ELEVATION_SCALE
					: 0
			const radius = 1 + relief + uiTerrainIcons.globeLift
			return [at[0] * radius, at[1] * radius, at[2] * radius] as const
		}
		for (const house of laid.houses)
			result.houses.push({ ...house, position: place(house) })
		for (const { from, to, elevation } of laid.walls)
			result.walls.push({
				from: place({ at: from, elevation }),
				to: place({ at: to, elevation }),
			})
	}
	return result
}

/** One flat square, drawn once for each instance. */
function square(instances: number): THREE.InstancedBufferGeometry {
	const geometry = new THREE.InstancedBufferGeometry()
	geometry.setAttribute(
		"position",
		new THREE.Float32BufferAttribute(
			[-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0],
			3,
		),
	)
	geometry.setIndex([0, 1, 2, 0, 2, 3])
	geometry.instanceCount = instances
	return geometry
}

function houseGeometry({
	view,
	houses,
}: HouseGeometryParams): THREE.InstancedBufferGeometry {
	// Northern houses first, so that each stands behind those below it.
	const up = view.kind === "globe" ? 2 : 1
	houses.sort((a, b) => b.position[up] - a.position[up])
	const anchor = new Float32Array(3 * houses.length)
	const house = new Float32Array(2 * houses.length)
	houses.forEach(({ position, kind, outlying }, i) => {
		anchor.set(position, 3 * i)
		house.set([HOUSE_GLYPHS.kinds.indexOf(kind), outlying ? 1 : 0], 2 * i)
	})
	const geometry = square(houses.length)
	geometry.setAttribute("anchor", new THREE.InstancedBufferAttribute(anchor, 3))
	geometry.setAttribute("house", new THREE.InstancedBufferAttribute(house, 2))
	return geometry
}

function wallGeometry(walls: PlacedWall[]): THREE.InstancedBufferGeometry {
	const from = new Float32Array(3 * walls.length)
	const to = new Float32Array(3 * walls.length)
	walls.forEach((wall, i) => {
		from.set(wall.from, 3 * i)
		to.set(wall.to, 3 * i)
	})
	const geometry = square(walls.length)
	geometry.setAttribute("from", new THREE.InstancedBufferAttribute(from, 3))
	geometry.setAttribute("to", new THREE.InstancedBufferAttribute(to, 3))
	return geometry
}

/** Spreads houses around the towns of a settlement group, once the view is close enough to see them. */
function add({ group, view, renderer, ground }: AddSprawlParams): void {
	const globe = view.kind === "globe"
	const houseSize = style.house * (globe ? 1 : MAP_UNITS_PER_RADIAN)
	const object = new THREE.LOD()
	let meshes: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = []
	object.update = (camera) => {
		const housePx = houseSize / worldPerPixel({ renderer, camera })
		for (const mesh of meshes) {
			mesh.visible = housePx > style.appearPx
			mesh.material.uniforms.housePx.value = housePx
		}
		if (meshes.length || housePx <= style.appearPx) return
		atlas ??= HOUSE_GLYPHS.atlas()
		const shared = {
			houseSize: { value: houseSize },
			housePx: { value: housePx },
			appearPx: { value: style.appearPx },
			globe: { value: globe },
		}
		const material = (
			vertexShader: string,
			fragmentShader: string,
			uniforms: Record<string, THREE.IUniform>,
		) =>
			new THREE.ShaderMaterial({
				vertexShader,
				fragmentShader,
				uniforms: { ...shared, ...uniforms },
				transparent: true,
				depthWrite: false,
				side: THREE.DoubleSide,
			})
		const { houses, walls } = placed({ group, view, ground: ground() })
		meshes = [
			new THREE.Mesh(
				wallGeometry(walls),
				material(WALL_VERTEX, WALL_FRAGMENT, {
					width: { value: uiParchment.walls.width },
					ink: { value: new THREE.Color(style.ink) },
					paper: { value: new THREE.Color(style.paper) },
				}),
			),
			new THREE.Mesh(
				houseGeometry({ view, houses }),
				material(VERTEX, FRAGMENT, {
					atlas: { value: atlas },
					outskirtsPx: { value: style.outskirtsPx },
					tiles: { value: HOUSE_GLYPHS.kinds.length },
				}),
			),
		]
		meshes.forEach((mesh, order) => {
			mesh.frustumCulled = false
			// Walls go down first, and the houses behind them stand over their northern side.
			mesh.renderOrder = style.renderOrder + order / 10
			if (!globe) addMapSlideClones(mesh)
			object.add(mesh)
		})
		object.updateWorldMatrix(false, true)
	}
	group.add(object)
}

export const SETTLEMENT_SPRAWL = { add }
