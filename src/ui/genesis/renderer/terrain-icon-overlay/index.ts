import * as THREE from "three"
import { uiTerrainIcons as style } from "@/ui/components/tokens"
import { addMapSlideClones } from "@/ui/genesis/renderer/map-export"
import { TERRAIN_GLYPHS } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs"
import type { IconTier } from "@/ui/genesis/renderer/terrain-icon-overlay/placement/types"
import type {
	CreateIconOverlayParams,
	IconSizeParams,
	ShownTier,
} from "@/ui/genesis/renderer/terrain-icon-overlay/types"
import { TOWN_CLEARINGS } from "@/ui/genesis/renderer/town-clearings"
import { worldPerPixel } from "@/ui/genesis/renderer/world-per-pixel"

const REFERENCE_PX = 24
const FULL_REGION_SPACINGS = 1.5
const VERTEX = `
attribute vec3 anchor;
attribute vec2 tile;
attribute vec4 icon;
attribute vec2 cleared;
uniform float iconSize;
uniform bool globe;
uniform vec2 tiles;
uniform mat4 clearProjection;
uniform float clearPixel;
${TOWN_CLEARINGS.glsl}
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
	float farmed = step(cleared.x, iconSize) * step(iconSize, cleared.y);
	vAlpha = shown * (1.0 - farmed) * smoothstep(0.05, 0.25, facing);
	vUv = (tile + vec2(position.x + 0.5, 0.5 - position.y)) / tiles;
	float size = iconSize * icon.x * mix(0.6, 1.0, shown);
	vec4 middle = clearProjection * (center + vec4(0.0, 0.15 * size, 0.0, 0.0));
	// An icon that would touch a town is left out whole.
	if (townDistance(0.5 + 0.5 * middle.xy / middle.w) * clearPixel < size * icon.w) vAlpha = 0.0;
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

function iconSize({ renderer, camera, regionSpacing }: IconSizeParams): number {
	const natural = REFERENCE_PX * worldPerPixel({ renderer, camera })
	return Math.max(
		natural,
		Math.min(regionSpacing * FULL_REGION_SPACINGS, natural * style.maxGrowth),
	)
}

function geometryOf({
	anchor,
	tile,
	icon,
}: IconTier): THREE.InstancedBufferGeometry {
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
	geometry.setAttribute("icon", new THREE.InstancedBufferAttribute(icon, 4))
	geometry.setAttribute(
		"cleared",
		new THREE.InstancedBufferAttribute(
			new Float32Array((anchor.length / 3) * 2),
			2,
		),
	)
	geometry.instanceCount = anchor.length / 3
	return geometry
}

/**
 * Shows one tier at a time: the smallest that holds every icon visible at the current size. Tiers are added as they are placed;
 * until that one arrives, the fullest one so far stands in.
 */
function create({
	atlas,
	renderer,
	globe,
	renderOrder,
	clearings,
}: CreateIconOverlayParams) {
	const material = new THREE.ShaderMaterial({
		vertexShader: VERTEX,
		fragmentShader: FRAGMENT,
		uniforms: {
			...clearings,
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
	const object = new THREE.LOD()
	const tiers: ShownTier[] = []
	let regionSpacing = 0
	// The renderer calls this for each camera just before it collects what to draw.
	object.update = (camera) => {
		const size = iconSize({ renderer, camera, regionSpacing })
		material.uniforms.iconSize.value = size
		const shown = tiers.find(({ tier }) => size >= tier.above) ?? tiers.at(-1)
		for (const { mesh } of tiers) mesh.visible = mesh === shown?.mesh
	}

	/** Leaves out plants at the sizes at which fields cover them, one array per tier; none puts them all back. */
	function clear(ranges: readonly Float32Array[]) {
		tiers.forEach(({ mesh }, k) => {
			const attribute = mesh.geometry.getAttribute("cleared")
			if (ranges[k]) attribute.array.set(ranges[k])
			else attribute.array.fill(0)
			attribute.needsUpdate = true
		})
	}

	function addTier(tier: IconTier) {
		const mesh = new THREE.Mesh(geometryOf(tier), material)
		mesh.frustumCulled = false
		mesh.renderOrder = renderOrder
		if (!globe) addMapSlideClones(mesh)
		object.add(mesh)
		tiers.push({ tier, mesh })
		regionSpacing = tier.regionSpacing
	}

	function dispose() {
		object.removeFromParent()
		for (const { mesh } of tiers) mesh.geometry.dispose()
		material.dispose()
	}

	return { object, addTier, clear, dispose }
}

export const TERRAIN_ICON_OVERLAY = { create }
