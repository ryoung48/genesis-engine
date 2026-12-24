import * as THREE from "three"
import { HASH } from "@/model/shared/random/hash"
import { uiTerrainIcons as style } from "@/ui/components/tokens"
import { createMapProjection } from "@/ui/genesis/renderer/map-projection"
import { TERRAIN_ELEVATION_SCALE } from "@/ui/genesis/renderer/terrain-geometry"
import { TERRAIN_GLYPHS } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs"
import { ICON_LAYOUT } from "@/ui/genesis/renderer/terrain-icon-overlay/layout"
import type {
	BuildIconMeshParams,
	GlobeIconsParams,
	IconSizeParams,
	MapIconsParams,
} from "@/ui/genesis/renderer/terrain-icon-overlay/types"
import { TERRAIN_ICONS } from "@/ui/genesis/shared/terrain-icons"

const REFERENCE_PX = 24
const LARGEST_SIZE = 0.4
const SMALLEST_REGION_SPACINGS = 0.6
const FULL_REGION_SPACINGS = 1.5
const ORDER_CHANNEL = 3
const VARIANT_CHANNEL = 4
const MIRROR_CHANNEL = 5
const MAP_UNITS_PER_RADIAN = 2 / Math.PI
const RELIEF_KINDS = new Set(
	(["mountain", "snowPeak"] as const).map((kind) =>
		TERRAIN_ICONS.kinds.indexOf(kind),
	),
)

const VERTEX = `
attribute vec3 anchor;
attribute vec2 tile;
attribute vec3 icon;
uniform float iconSize;
uniform bool globe;
uniform vec2 tiles;
varying vec2 vUv;
varying float vAlpha;
void main() {
	float shown = 1.0 - smoothstep(icon.y * 0.98, icon.y, iconSize);
	vec4 center = modelViewMatrix * vec4(anchor, 1.0);
	float facing = globe
		? dot(normalize(mat3(modelViewMatrix) * anchor), normalize(-center.xyz))
		: 1.0;
	vAlpha = shown * smoothstep(0.05, 0.25, facing);
	vUv = (tile + vec2(position.x * icon.z + 0.5, 0.5 - position.y)) / tiles;
	float size = iconSize * icon.x * mix(0.6, 1.0, shown);
	vec4 corner = center + vec4(position.x * size, (position.y + 0.2) * size, 0.0, 0.0);
	gl_Position = projectionMatrix * corner;
	if (globe) {
		vec4 nearer = projectionMatrix * (corner + vec4(0.0, 0.0, size, 0.0));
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
	if (texel.a < 0.01) discard;
	gl_FragColor = vec4(texel.rgb, texel.a * vAlpha);
	#include <colorspace_fragment>
}`

function worldPerPixel({
	renderer,
	camera,
}: Pick<IconSizeParams, "renderer" | "camera">): number {
	const target = renderer.getRenderTarget()
	const height = target
		? target.height
		: renderer.domElement.height / renderer.getPixelRatio()
	if (camera instanceof THREE.OrthographicCamera)
		return (camera.top - camera.bottom) / camera.zoom / height
	if (camera instanceof THREE.PerspectiveCamera)
		return (
			(2 *
				Math.max(camera.position.length() - 1, camera.near) *
				Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) /
			height
		)
	return 0
}

function iconSize({ renderer, camera, regionSpacing }: IconSizeParams): number {
	const natural = REFERENCE_PX * worldPerPixel({ renderer, camera })
	return Math.max(
		natural,
		Math.min(regionSpacing * FULL_REGION_SPACINGS, natural * style.maxGrowth),
	)
}

function drawOrder(sites: BuildIconMeshParams["sites"]): Int32Array {
	const priority = Float32Array.from(
		sites.region,
		(region, i) =>
			HASH.unit({ seed: 0, channel: ORDER_CHANNEL, salt: region }) -
			(RELIEF_KINDS.has(sites.kind[i]) ? 1 : 0),
	)
	return Int32Array.from(priority.keys()).sort(
		(a, b) => priority[a] - priority[b],
	)
}

function build({
	sites,
	atlas,
	positions,
	upAxis,
	regionSpacing,
	globe,
}: BuildIconMeshParams): THREE.Mesh {
	const fits = ICON_LAYOUT.largestFittingSize({
		positions,
		spacing: sites.spacingPx.map((px) => px / REFERENCE_PX),
		order: drawOrder(sites),
		largest: LARGEST_SIZE,
		smallest: regionSpacing * SMALLEST_REGION_SPACINGS,
	})
	const drawn = Int32Array.from(sites.region.keys())
		.filter((i) => fits[i] > 0)
		.sort((a, b) => positions[3 * b + upAxis] - positions[3 * a + upAxis])
	const anchor = new Float32Array(drawn.length * 3)
	const tile = new Float32Array(drawn.length * 2)
	const icon = new Float32Array(drawn.length * 3)
	drawn.forEach((i, k) => {
		const salt = sites.region[i]
		const kind = sites.kind[i]
		const variant = Math.floor(
			HASH.unit({ seed: 0, channel: VARIANT_CHANNEL, salt }) *
				TERRAIN_GLYPHS.variants,
		)
		const mirror =
			HASH.unit({ seed: 0, channel: MIRROR_CHANNEL, salt }) < 0.5 ? -1 : 1
		anchor.set(positions.subarray(3 * i, 3 * i + 3), 3 * k)
		tile.set(TERRAIN_GLYPHS.tile({ kind, variant }), 2 * k)
		icon.set(
			[style.sizePx[TERRAIN_ICONS.kinds[kind]] / REFERENCE_PX, fits[i], mirror],
			3 * k,
		)
	})

	const geometry = new THREE.InstancedBufferGeometry()
	geometry.setAttribute(
		"position",
		new THREE.Float32BufferAttribute(
			[-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0],
			3,
		),
	)
	geometry.setIndex([0, 1, 2, 0, 2, 3])
	geometry.setAttribute("anchor", new THREE.InstancedBufferAttribute(anchor, 3))
	geometry.setAttribute("tile", new THREE.InstancedBufferAttribute(tile, 2))
	geometry.setAttribute("icon", new THREE.InstancedBufferAttribute(icon, 3))
	geometry.instanceCount = drawn.length

	const material = new THREE.ShaderMaterial({
		vertexShader: VERTEX,
		fragmentShader: FRAGMENT,
		uniforms: {
			atlas: { value: atlas },
			iconSize: { value: 0 },
			globe: { value: globe },
			tiles: {
				value: new THREE.Vector2(TERRAIN_GLYPHS.columns, TERRAIN_GLYPHS.rows),
			},
		},
		transparent: true,
		depthWrite: false,
	})
	const mesh = new THREE.Mesh(geometry, material)
	mesh.frustumCulled = false
	mesh.renderOrder = style.renderOrder
	mesh.onBeforeRender = (renderer, _scene, camera) => {
		material.uniforms.iconSize.value = iconSize({
			renderer,
			camera,
			regionSpacing,
		})
	}
	return mesh
}

function regionAngle(numRegions: number): number {
	return Math.sqrt((4 * Math.PI) / numRegions)
}

function globe({ sites, atlas, raised }: GlobeIconsParams): THREE.Mesh {
	const positions = new Float32Array(sites.region.length * 3)
	sites.region.forEach((region, i) => {
		const x = sites.r_xyz[3 * region]
		const y = sites.r_xyz[3 * region + 1]
		const z = sites.r_xyz[3 * region + 2]
		const relief = raised
			? Math.max(0, sites.elevation[region]) * TERRAIN_ELEVATION_SCALE
			: 0
		const scale = (1 + relief + style.globeLift) / Math.hypot(x, y, z)
		positions.set([x * scale, y * scale, z * scale], 3 * i)
	})
	return build({
		sites,
		atlas,
		positions,
		upAxis: 2,
		regionSpacing: regionAngle(sites.numRegions),
		globe: true,
	})
}

function map({
	sites,
	atlas,
	projectionLatitudeDeg,
}: MapIconsParams): THREE.Mesh {
	const projection = createMapProjection(0, projectionLatitudeDeg)
	const positions = new Float32Array(sites.region.length * 3)
	sites.region.forEach((region, i) => {
		const x = sites.r_xyz[3 * region]
		const y = sites.r_xyz[3 * region + 1]
		const z = sites.r_xyz[3 * region + 2]
		const { lon, lat } = projection.projectCartesian(x, y, z)
		positions.set(projection.projectRadians(lon, lat, style.mapDepth), 3 * i)
	})
	return build({
		sites,
		atlas,
		positions,
		upAxis: 1,
		regionSpacing: regionAngle(sites.numRegions) * MAP_UNITS_PER_RADIAN,
		globe: false,
	})
}

export const TERRAIN_ICON_OVERLAY = { globe, map }
