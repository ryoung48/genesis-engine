import * as THREE from "three"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { uiParchment as style } from "@/ui/components/tokens"
import type {
	BlurParams,
	PaperStyle,
	SetPaperStyleParams,
} from "@/ui/genesis/renderer/paper/types"

const STYLE_INDEX: Record<PaperStyle, number> = { off: 0, tint: 1, surface: 2 }
const ATTRIBUTE = "paper"
const SHORE_PASSES = 5
const RELIEF_PASSES = 3
const FULL_RELIEF_KM = 4
const FULL_DEPTH_KM = 5

const glslColor = (color: string) => {
	const { r, g, b } = new THREE.Color(color)
	return `vec3(${[r, g, b].map((value) => value.toFixed(5)).join(", ")})`
}

const VERTEX_DECLARATIONS = `
attribute vec3 ${ATTRIBUTE};
varying vec3 vPaper;
`

/** Noise lives on the sphere, so stains match between the globe and the flat map and have no seam. */
const FRAGMENT_DECLARATIONS = `
varying vec3 vPaper;
uniform float uPaperStyle;
float paperHash(vec3 p) {
	p = fract(p * vec3(0.1031, 0.1030, 0.0973));
	p += dot(p, p.yxz + 33.33);
	return fract((p.x + p.y) * p.z);
}
float paperNoise(vec3 p) {
	vec3 cell = floor(p);
	vec3 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(
		mix(
			mix(paperHash(cell), paperHash(cell + vec3(1.0, 0.0, 0.0)), f.x),
			mix(paperHash(cell + vec3(0.0, 1.0, 0.0)), paperHash(cell + vec3(1.0, 1.0, 0.0)), f.x),
			f.y),
		mix(
			mix(paperHash(cell + vec3(0.0, 0.0, 1.0)), paperHash(cell + vec3(1.0, 0.0, 1.0)), f.x),
			mix(paperHash(cell + vec3(0.0, 1.0, 1.0)), paperHash(cell + vec3(1.0, 1.0, 1.0)), f.x),
			f.y),
		f.z) - 0.5;
}
float paperGrain(vec3 p, float pixel) {
	float level = log2(0.35 / pixel);
	float scale = exp2(floor(level));
	return mix(paperNoise(p * scale), paperNoise(p * scale * 2.0), fract(level));
}
float paperTexture(vec3 p) {
	float pixel = max(length(fwidth(p)), 0.00001);
	vec3 q = p + 0.12 * vec3(paperNoise(p * 4.0), paperNoise(p * 4.0 + 7.0), paperNoise(p * 4.0 + 13.0));
	float stain = paperNoise(q * 3.0) + 0.6 * paperNoise(q * 8.0 + 3.0) + 0.35 * paperNoise(q * 21.0) + 0.2 * paperNoise(q * 55.0);
	float grain = paperGrain(p + 5.0, pixel) + 0.8 * paperGrain(p * 0.31, pixel);
	return 1.0 + ${style.stain.toFixed(3)} * stain + ${style.grain.toFixed(3)} * grain;
}
vec3 paperTint(vec3 color, vec3 p) {
	if (uPaperStyle < 0.5) return color;
	float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
	return mix(vec3(luma), color, ${style.tintSaturation.toFixed(3)}) * ${glslColor(style.tint)} * paperTexture(p);
}
vec3 paperSurface(vec3 color, vec3 p) {
	if (uPaperStyle < 1.5) return paperTint(color, p);
	float sea = step(0.5, vPaper.x);
	float height = vPaper.y;
	float shore = 1.0 - abs(2.0 * vPaper.z - 1.0);
	vec3 land = mix(${glslColor(style.land)}, ${glslColor(style.highland)}, height);
	land *= 1.0 - ${style.shoreShade.toFixed(3)} * shore;
	vec3 water = mix(${glslColor(style.shallows)}, ${glslColor(style.deep)}, height);
	vec3 paper = mix(land, water, sea);
	return mix(paper, color * ${glslColor(style.tint)}, ${style.colorTrace.toFixed(3)}) * paperTexture(p);
}
`

function blur({
	mesh: { numRegions, adjOffset, adjList },
	values,
	passes,
}: BlurParams): Float32Array {
	let current = values
	for (let pass = 0; pass < passes; pass++) {
		const next = new Float32Array(numRegions)
		for (let region = 0; region < numRegions; region++) {
			let sum = current[region]
			for (let k = adjOffset[region]; k < adjOffset[region + 1]; k++)
				sum += current[adjList[k]]
			next[region] = sum / (1 + adjOffset[region + 1] - adjOffset[region])
		}
		current = next
	}
	return current
}

const fields = new WeakMap<SerializedGenesisWorld, Uint8Array>()

/** Per region, as bytes: sea or land, height or depth, and share of land nearby. */
function regionFields(world: SerializedGenesisWorld): Uint8Array {
	const known = fields.get(world)
	if (known) return known
	const { mesh, isLand, elevation_km } = world
	const land = Float32Array.from(isLand, (value) => (value ? 1 : 0))
	const height = blur({
		mesh,
		values: Float32Array.from(elevation_km, (km, region) =>
			land[region]
				? Math.min(1, Math.max(0, km) / FULL_RELIEF_KM)
				: Math.min(1, Math.max(0, -km) / FULL_DEPTH_KM),
		),
		passes: RELIEF_PASSES,
	})
	const shore = blur({ mesh, values: land, passes: SHORE_PASSES })
	const result = new Uint8Array(mesh.numRegions * 3)
	for (let region = 0; region < mesh.numRegions; region++) {
		result[3 * region] = land[region] ? 0 : 255
		result[3 * region + 1] = 255 * height[region]
		result[3 * region + 2] = 255 * shore[region]
	}
	fields.set(world, result)
	return result
}

function setStyle({
	mesh,
	world,
	faceToRegion,
	style: next,
}: SetPaperStyleParams): void {
	const material = mesh.material
	if (Array.isArray(material)) return
	material.userData.paperStyle.value = STYLE_INDEX[next]
	if (next !== "surface" || mesh.geometry.hasAttribute(ATTRIBUTE)) return
	const source = regionFields(world)
	const values = new Uint8Array(faceToRegion.length * 9)
	faceToRegion.forEach((region, face) => {
		for (let k = 0; k < 9; k++)
			values[9 * face + k] = source[3 * region + (k % 3)]
	})
	mesh.geometry.setAttribute(
		ATTRIBUTE,
		new THREE.BufferAttribute(values, 3, true),
	)
}

/** Uniform that a material needs for the paper functions; setStyle changes it. */
function uniform(material: THREE.Material): { value: number } {
	material.userData.paperStyle ??= { value: STYLE_INDEX.off }
	return material.userData.paperStyle
}

export const PAPER = {
	vertexDeclarations: VERTEX_DECLARATIONS,
	fragmentDeclarations: FRAGMENT_DECLARATIONS,
	uniform,
	setStyle,
}
