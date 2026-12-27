import * as THREE from "three"
import { uiDisease as style } from "@/ui/components/tokens"
import type {
	ApplyDiseaseParams,
	CornerTintsParams,
	WriteAttributeParams,
} from "@/ui/genesis/renderer/disease-overlay/types"
import { REGION_BLUR } from "@/ui/genesis/renderer/region-blur"
import { TRIANGLE_VALUES } from "@/ui/genesis/renderer/triangle-values"
import type { DiseaseOverlay } from "@/ui/genesis/shared/disease-display/types"

const SEVERITY = "diseaseSeverity"

/** Holds the weight first, because a missing attribute reads as 0, 0, 0, 1. */
const TINT = "diseaseTint"

const BLUR_PASSES = 2

/** Makes up for what the blur takes from the middle of small outbreaks. */
const BLUR_GAIN = 1.35

const glslColor = (color: string) =>
	`vec3(${new THREE.Color(color)
		.toArray()
		.map((value) => value.toFixed(5))
		.join(", ")})`

const VERTEX_DECLARATIONS = `
attribute float ${SEVERITY};
attribute vec4 ${TINT};
varying float vDiseaseSeverity;
varying vec4 vDiseaseTint;
void passDisease() {
	vDiseaseSeverity = ${SEVERITY};
	vDiseaseTint = ${TINT};
}
`

/** Blood seeps along the edges between cells, and swallows the cells as an outbreak worsens. Needs the paper shader functions. */
const FRAGMENT_DECLARATIONS = `
varying float vDiseaseSeverity;
varying vec4 vDiseaseTint;
vec2 diseaseCells(vec3 p) {
	vec3 cell = floor(p);
	vec3 f = p - cell;
	float nearest = 8.0;
	float second = 8.0;
	for (int x = -1; x <= 1; x++)
	for (int y = -1; y <= 1; y++)
	for (int z = -1; z <= 1; z++) {
		vec3 offset = vec3(float(x), float(y), float(z));
		vec3 id = cell + offset;
		vec3 jitter = vec3(paperHash(id), paperHash(id + 17.0), paperHash(id + 41.0));
		vec3 gap = offset + jitter - f;
		float distance2 = dot(gap, gap);
		if (distance2 < nearest) {
			second = nearest;
			nearest = distance2;
		} else if (distance2 < second) second = distance2;
	}
	return vec2(sqrt(nearest), sqrt(second));
}
vec2 diseasePattern(vec3 p, float frequency) {
	vec3 q = p * frequency;
	q += 0.55 * vec3(paperNoise(q * 1.7), paperNoise(q * 1.7 + 9.0), paperNoise(q * 1.7 + 23.0));
	vec2 cells = diseaseCells(q);
	float edge = cells.y - cells.x;
	float clump = paperNoise(q * 0.45 + 31.0) + 0.6 * paperNoise(q * 1.1 + 5.0);
	float fray = paperNoise(q * 4.0) + 0.5 * paperNoise(q * 9.0);
	return vec2(0.7 - 1.7 * edge + 0.8 * clump + 0.6 * fray, 0.5 - cells.x + 0.6 * fray);
}
vec3 withDisease(vec3 color, vec3 p) {
	color = mix(color, paperTint(vDiseaseTint.yzw, p), vDiseaseTint.x);
	if (vDiseaseSeverity <= 0.001) return color;
	float pixel = max(length(fwidth(p)), 0.000001);
	float level = clamp(log2(0.12 / pixel), 4.0, 10.0);
	float base = floor(level);
	vec2 pattern = mix(
		diseasePattern(p, exp2(base)),
		diseasePattern(p, exp2(base + 1.0)),
		smoothstep(0.3, 0.7, level - base));
	float severity = clamp(vDiseaseSeverity, 0.0, 1.0);
	float seep = pattern.x + 1.05 * severity - 1.1;
	float blood = smoothstep(0.0, 0.3, seep) * smoothstep(0.0, 0.25, severity);
	color *= 1.0 + ${style.patchiness.toFixed(3)} * clamp(pattern.y, -0.6, 0.6);
	vec3 stain = mix(${glslColor(style.blood)}, ${glslColor(style.clot)}, smoothstep(0.35, 1.25, seep * 0.8 + 0.45 * severity));
	return mix(color, paperTint(stain, p), ${style.bloodOpacity.toFixed(3)} * blood);
}
`

const smoothed = new WeakMap<
	DiseaseOverlay,
	{ regions: Float32Array; triangles: Float32Array }
>()

/** Severity eases between provinces, and stops at the edge of the sick land. */
function smoothSeverity(overlay: DiseaseOverlay) {
	const known = smoothed.get(overlay)
	if (known) return known
	const { mesh } = overlay.world
	const regions = REGION_BLUR.blur({
		mesh,
		values: overlay.regionSeverity,
		passes: BLUR_PASSES,
	})
	regions.forEach((severity, region) => {
		regions[region] = Math.min(1, severity * BLUR_GAIN)
	})
	const triangles = TRIANGLE_VALUES.average({ mesh, values: regions })
	overlay.regionSeverity.forEach((severity, region) => {
		if (severity === 0) regions[region] = 0
	})
	const result = { regions, triangles }
	smoothed.set(overlay, result)
	return result
}

/** Provinces keep a hard edge, so every corner of a face takes the tint of its region. */
function cornerTints({ mesh, overlay }: CornerTintsParams): Float32Array {
	const { s_begin_r } = overlay.world.mesh
	const faceSides: Int32Array = mesh.userData.faceSides
	const values = new Float32Array(faceSides.length * 12)
	faceSides.forEach((side, face) => {
		const offset = 4 * s_begin_r[side]
		const tint = overlay.regionTint.subarray(offset, offset + 4)
		for (let corner = 0; corner < 3; corner++)
			values.set(tint, 12 * face + 4 * corner)
	})
	return values
}

function writeAttribute({
	geometry,
	name,
	values,
	size,
}: WriteAttributeParams): void {
	const attribute = geometry.getAttribute(name)
	if (attribute instanceof THREE.BufferAttribute) {
		attribute.copyArray(values)
		attribute.needsUpdate = true
	} else geometry.setAttribute(name, new THREE.BufferAttribute(values, size))
}

function apply({ mesh, overlay }: ApplyDiseaseParams): void {
	const { geometry } = mesh
	if (!overlay) {
		for (const name of [SEVERITY, TINT])
			if (geometry.hasAttribute(name)) geometry.deleteAttribute(name)
		return
	}
	writeAttribute({
		geometry,
		name: SEVERITY,
		size: 1,
		values: TRIANGLE_VALUES.corners({
			mesh,
			world: overlay.world,
			...smoothSeverity(overlay),
			skip: 0,
		}),
	})
	writeAttribute({
		geometry,
		name: TINT,
		size: 4,
		values: cornerTints({ mesh, overlay }),
	})
}

export const DISEASE_OVERLAY = {
	vertexDeclarations: VERTEX_DECLARATIONS,
	fragmentDeclarations: FRAGMENT_DECLARATIONS,
	apply,
}
