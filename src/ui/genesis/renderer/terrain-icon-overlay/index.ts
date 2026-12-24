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
	HeadStartParams,
	IconSizeParams,
	MapIconsParams,
} from "@/ui/genesis/renderer/terrain-icon-overlay/types"
import { TERRAIN_ICONS } from "@/ui/genesis/shared/terrain-icons"

const REFERENCE_PX = 24
const LARGEST_SIZE = 0.4
const SMALLEST_REGION_SPACINGS = 0.6
const FULL_REGION_SPACINGS = 1.5
const EXTRA_COPY_SPACINGS = 1.6
/** Half a clump, as a share of its tile. */
const CLUMP_REACH = 0.35
/** Groves settle before smaller clumps, which then fill the gaps. */
const GROVE_PRIORITY = 0.9
/** Volcanoes settle first, then ranges, then everything else. */
const VOLCANO_PRIORITY = 6
const RANGE_PRIORITY = 2
const ORDER_CHANNEL = 3
const VARIANT_CHANNEL = 4
const MAP_UNITS_PER_RADIAN = 2 / Math.PI
const VERTEX = `
attribute vec3 anchor;
attribute vec2 tile;
attribute vec3 icon;
uniform float iconSize;
uniform bool globe;
uniform vec2 tiles;
varying vec2 vUv;
varying float vAlpha;
varying float vInk;
void main() {
	vInk = icon.z;
	float shown = 1.0 - smoothstep(icon.y * 0.98, icon.y, iconSize);
	vec4 center = modelViewMatrix * vec4(anchor, 1.0);
	float facing = globe
		? dot(normalize(mat3(modelViewMatrix) * anchor), normalize(-center.xyz))
		: 1.0;
	vAlpha = shown * smoothstep(0.05, 0.25, facing);
	vUv = (tile + vec2(position.x + 0.5, 0.5 - position.y)) / tiles;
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
uniform float silhouette;
varying vec2 vUv;
varying float vAlpha;
varying float vInk;
void main() {
	vec4 texel = texture2D(atlas, vUv);
	if (texel.a < 0.5 * silhouette) discard;
	float ink = clamp((texel.a - silhouette) / (1.0 - silhouette), 0.0, 1.0);
	gl_FragColor = vec4(texel.rgb, ink * vInk * vAlpha);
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

function isRange(kind: number): boolean {
	const name = TERRAIN_ICONS.kinds[kind]
	return name === "mountain" || name === "snowPeak"
}

function isVolcano(kind: number): boolean {
	return TERRAIN_ICONS.kinds[kind] === "volcano"
}

function isRelief(kind: number): boolean {
	return TERRAIN_ICONS.reliefKinds.has(TERRAIN_ICONS.kinds[kind])
}

/** Small relief is drawn fainter, so the big peaks lead the eye. */
function inkStrength(scale: number): number {
	const [least, most] = style.reliefScale
	return THREE.MathUtils.lerp(
		style.faintestInk,
		1,
		(scale - least) / (most - least),
	)
}

function headStart({ sites, i }: HeadStartParams): number {
	if (isVolcano(sites.kind[i])) return VOLCANO_PRIORITY
	if (isRange(sites.kind[i])) return RANGE_PRIORITY + sites.scale[i]
	return GROVE_PRIORITY * sites.group[i]
}

function drawOrder(sites: BuildIconMeshParams["sites"]): Int32Array {
	const priority = Float32Array.from(
		sites.id,
		(id, i) =>
			HASH.unit({ seed: 0, channel: ORDER_CHANNEL, salt: id }) -
			headStart({ sites, i }),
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
	const widthOf = (i: number) =>
		(TERRAIN_GLYPHS.tileWidthPx(sites.kind[i]) * sites.scale[i]) / REFERENCE_PX
	const spacing = sites.spacingPx.map((px) => px / REFERENCE_PX)
	const fits = ICON_LAYOUT.largestFittingSize({
		positions,
		spacing,
		order: drawOrder(sites),
		// Volcanoes stand among the peaks of a range, whichever settled first.
		rank: sites.kind.map((kind) => (isVolcano(kind) ? 1 : 0)),
		largestConsidered: spacing.map((clear, i) => {
			// While icons are wider than regions, one candidate per region is enough.
			const crowd =
				sites.copy[i] === 0
					? LARGEST_SIZE
					: (regionSpacing * EXTRA_COPY_SPACINGS) / clear
			if (sites.group[i] === 0) return crowd
			// A clump waits until it fits on its side of the coast.
			const reach = CLUMP_REACH * widthOf(i)
			return Math.min(crowd, (sites.seaDistance[i] * regionSpacing) / reach)
		}),
		largest: LARGEST_SIZE,
		smallest: regionSpacing * SMALLEST_REGION_SPACINGS,
	})
	// Nearest first: each icon stencils out the ones behind it.
	const drawn = Int32Array.from(sites.id.keys())
		.filter((i) => fits[i] > 0)
		.sort((a, b) => positions[3 * a + upAxis] - positions[3 * b + upAxis])
	const anchor = new Float32Array(drawn.length * 3)
	const tile = new Float32Array(drawn.length * 2)
	const icon = new Float32Array(drawn.length * 3)
	drawn.forEach((i, k) => {
		const salt = sites.id[i]
		const kind = sites.kind[i]
		const pick = HASH.unit({ seed: 0, channel: VARIANT_CHANNEL, salt })
		anchor.set(positions.subarray(3 * i, 3 * i + 3), 3 * k)
		tile.set(TERRAIN_GLYPHS.tile({ kind, group: sites.group[i], pick }), 2 * k)
		icon.set(
			[widthOf(i), fits[i], isRelief(kind) ? inkStrength(sites.scale[i]) : 1],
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
			silhouette: { value: TERRAIN_GLYPHS.silhouetteAlpha },
			iconSize: { value: 0 },
			globe: { value: globe },
			tiles: {
				value: new THREE.Vector2(TERRAIN_GLYPHS.columns, TERRAIN_GLYPHS.rows),
			},
		},
		transparent: true,
		depthWrite: false,
		stencilWrite: true,
		stencilRef: 1,
		stencilFunc: THREE.NotEqualStencilFunc,
		stencilZPass: THREE.ReplaceStencilOp,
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
	const positions = new Float32Array(sites.xyz.length)
	for (let i = 0; i < sites.id.length; i++) {
		const x = sites.xyz[3 * i]
		const y = sites.xyz[3 * i + 1]
		const z = sites.xyz[3 * i + 2]
		const relief = raised
			? Math.max(0, sites.elevation[i]) * TERRAIN_ELEVATION_SCALE
			: 0
		const scale = 1 + relief + style.globeLift
		positions.set([x * scale, y * scale, z * scale], 3 * i)
	}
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
	const positions = new Float32Array(sites.xyz.length)
	for (let i = 0; i < sites.id.length; i++) {
		const x = sites.xyz[3 * i]
		const y = sites.xyz[3 * i + 1]
		const z = sites.xyz[3 * i + 2]
		const { lon, lat } = projection.projectCartesian(x, y, z)
		positions.set(projection.projectRadians(lon, lat, style.mapDepth), 3 * i)
	}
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
