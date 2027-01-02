import * as THREE from "three"
import { uiTerrainIcons as style } from "@/ui/components/tokens"
import { addMapSlideClones } from "@/ui/genesis/renderer/map-export"
import { TERRAIN_GLYPHS } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs"
import type { IconTier } from "@/ui/genesis/renderer/terrain-icon-overlay/placement/types"
import { ICON_STENCIL_BIT } from "@/ui/genesis/renderer/terrain-icon-overlay/stencil"
import type {
	CreateIconOverlayParams,
	IconSizeParams,
} from "@/ui/genesis/renderer/terrain-icon-overlay/types"
import { TOWN_CLEARINGS } from "@/ui/genesis/renderer/town-clearings"
import { worldPerPixel } from "@/ui/genesis/renderer/world-per-pixel"

const REFERENCE_PX = 24
const FULL_REGION_SPACINGS = 1.5
/** Before the rivers. */
const MASK_RENDER_ORDER = -1
const VERTEX = `
attribute vec3 anchor;
attribute vec4 tile;
attribute vec4 icon;
attribute vec3 trait;
attribute vec2 cover;
uniform float swell;
uniform float peakSwell;
uniform vec2 peakGrid;
uniform vec2 lushGrid;
uniform bool rivers;
uniform float iconSize;
uniform bool globe;
uniform vec2 farGrid;
uniform vec2 nearGrid;
uniform float detail;
uniform mat4 clearProjection;
uniform float clearPixel;
${TOWN_CLEARINGS.glsl}
varying vec2 vUv;
varying vec2 vNearUv;
varying float vSheet;
varying float vDetail;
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
	vec2 inTile = vec2(position.x + 0.5, 0.5 - position.y);
	vUv = (tile.xy + inTile) / farGrid;
	// Which close-up drawings: 0 the common ones, 1 the peaks, 2 wet ground and hills.
	vSheet = tile.w > -0.5 ? 0.0 : tile.w > ${TERRAIN_GLYPHS.lushRow}.0 + 0.5 ? 1.0 : 2.0;
	vNearUv = vSheet > 1.5
		? (vec2(tile.z, ${TERRAIN_GLYPHS.lushRow}.0 - tile.w) + inTile) / lushGrid
		: vSheet > 0.5
			? (vec2(tile.z, -1.0 - tile.w) + inTile) / peakGrid
			: (tile.zw + inTile) / nearGrid;
	vDetail = tile.x < 0.0 ? 1.0 : tile.z < 0.0 ? 0.0 : detail;
	float size = iconSize * icon.x * mix(0.6, 1.0, shown) * mix(1.0, trait.x, swell);
	vAlpha *= 1.0 - smoothstep(trait.z - 0.1, trait.z, swell * 0.9);
	if (trait.y > 0.5 && !rivers) vAlpha = 0.0;
	// A mountain that has grown over an icon hides it.
	float grown = iconSize * mix(1.0, peakSwell, swell);
	if (swell > 0.0 && iconSize < cover.y) vAlpha *= 1.0 - smoothstep(cover.x * 0.96, cover.x, grown);
	vec4 middle = clearProjection * (center + vec4(0.0, 0.15 * size, 0.0, 0.0));
	// An icon that would touch a town is left out whole.
	// Volcanoes and calderas, peak rows 2 and 3, are landmarks: a hamlet at their foot must not take them off the map.
	float footprint = vSheet > 0.5 && vSheet < 1.5 && tile.w < -2.5 ? size / mix(1.0, trait.x, swell) : size;
	if (townDistance(0.5 + 0.5 * middle.xy / middle.w) * clearPixel < footprint * icon.w) vAlpha = 0.0;
	vec4 corner = center + vec4(position.x * size, (position.y + 0.2) * size, 0.0, 0.0);
	gl_Position = projectionMatrix * corner;
	if (globe) {
		vec4 nearer = projectionMatrix * (corner + vec4(0.0, 0.0, size, 0.0));
		gl_Position.z = nearer.z / nearer.w * gl_Position.w;
	}
	if (vAlpha <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`

const FRAGMENT = `
uniform sampler2D farAtlas;
uniform sampler2D nearAtlas;
uniform sampler2D peakAtlas;
uniform sampler2D lushAtlas;
uniform float silhouette;
varying vec2 vUv;
varying vec2 vNearUv;
varying float vSheet;
varying float vDetail;
varying float vAlpha;
varying float vInk;
void main() {
	vec4 close = vSheet > 1.5
		? texture2D(lushAtlas, vNearUv)
		: vSheet > 0.5 ? texture2D(peakAtlas, vNearUv) : texture2D(nearAtlas, vNearUv);
	vec4 texel = mix(texture2D(farAtlas, vUv), close, vDetail);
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
	trait,
	cover,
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
	geometry.setAttribute("tile", new THREE.InstancedBufferAttribute(tile, 4))
	geometry.setAttribute("icon", new THREE.InstancedBufferAttribute(icon, 4))
	geometry.setAttribute("trait", new THREE.InstancedBufferAttribute(trait, 3))
	geometry.setAttribute("cover", new THREE.InstancedBufferAttribute(cover, 2))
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
	clearings,
	riversShown,
}: CreateIconOverlayParams) {
	const material = new THREE.ShaderMaterial({
		vertexShader: VERTEX,
		fragmentShader: FRAGMENT,
		uniforms: {
			...clearings,
			farAtlas: { value: atlas.far },
			nearAtlas: { value: atlas.near },
			peakAtlas: { value: atlas.peaks },
			lushAtlas: { value: atlas.lush },
			lushGrid: { value: new THREE.Vector2(...TERRAIN_GLYPHS.lushGrid) },
			peakGrid: { value: new THREE.Vector2(...TERRAIN_GLYPHS.peakGrid) },
			swell: { value: 0 },
			peakSwell: { value: style.closeSwell.peak },
			detail: { value: 0 },
			rivers: { value: false },
			silhouette: { value: TERRAIN_GLYPHS.silhouetteAlpha },
			iconSize: { value: 0 },
			globe: { value: globe },
			farGrid: { value: new THREE.Vector2(...TERRAIN_GLYPHS.farGrid) },
			nearGrid: { value: new THREE.Vector2(...TERRAIN_GLYPHS.nearGrid) },
		},
		transparent: true,
		depthWrite: false,
		stencilWrite: true,
		stencilRef: 1,
		stencilFunc: THREE.NotEqualStencilFunc,
		stencilZPass: THREE.ReplaceStencilOp,
	})
	// Marks what the drawings cover before the rivers are drawn, so that they stay behind the see-through ones too.
	const mask = new THREE.ShaderMaterial({
		vertexShader: VERTEX,
		fragmentShader: FRAGMENT,
		uniforms: material.uniforms,
		transparent: true,
		depthWrite: false,
		colorWrite: false,
		stencilWrite: true,
		stencilRef: ICON_STENCIL_BIT,
		stencilWriteMask: ICON_STENCIL_BIT,
		stencilZPass: THREE.ReplaceStencilOp,
	})
	const object = new THREE.LOD()
	const tiers: { above: number; mesh: THREE.Mesh }[] = []
	let regionSpacing = 0
	// The renderer calls this for each camera just before it collects what to draw.
	object.update = (camera) => {
		const size = iconSize({ renderer, camera, regionSpacing })
		material.uniforms.iconSize.value = size
		material.uniforms.rivers.value = riversShown()
		const growth = size / (REFERENCE_PX * worldPerPixel({ renderer, camera }))
		// Until the close-up drawings are painted, the ones seen from afar stand in.
		material.uniforms.detail.value = atlas.closeUpPainted()
			? THREE.MathUtils.smoothstep(growth, ...style.detailGrowth)
			: 0
		material.uniforms.swell.value = THREE.MathUtils.smoothstep(
			growth,
			...style.swellGrowth,
		)
		const shown = tiers.find(({ above }) => size >= above) ?? tiers.at(-1)
		for (const { mesh } of tiers) mesh.visible = mesh === shown?.mesh
	}

	function addTier(tier: IconTier) {
		const mesh = new THREE.Mesh(geometryOf(tier), material)
		mesh.frustumCulled = false
		mesh.renderOrder = style.renderOrder
		const masking = new THREE.Mesh(mesh.geometry, mask)
		masking.frustumCulled = false
		masking.renderOrder = MASK_RENDER_ORDER
		mesh.add(masking)
		if (!globe) addMapSlideClones(mesh)
		object.add(mesh)
		tiers.push({ above: tier.above, mesh })
		regionSpacing = tier.regionSpacing
	}

	function dispose() {
		object.removeFromParent()
		for (const { mesh } of tiers) mesh.geometry.dispose()
		material.dispose()
		mask.dispose()
	}

	return { object, addTier, dispose }
}

export const TERRAIN_ICON_OVERLAY = { create }
