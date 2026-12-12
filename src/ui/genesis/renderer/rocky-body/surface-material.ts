import * as THREE from "three"
import type { RockySurfaceInput } from "@/ui/genesis/renderer/rocky-body/types"

const RELIEF = 1.4
const ICE_COLOR = new THREE.Color(0.93, 0.93, 0.95)
// Weathered basalt crust, a mid grey like the lunar maria, so the craters read.
const CRUST_COLOR = "0.11, 0.105, 0.1"
// Iron oxidised by lava heat stains the crust rust-red around molten areas.
const RUST_COLOR = "0.09, 0.035, 0.025"
// Incandescent colour runs from dull red at ~900 K through orange near
// 1200 K to yellow-orange at basaltic eruption temperatures (~1450 K). Visible
// emission climbs far faster than linearly with temperature, so brightness
// goes as heat^1.5: lava edges and crust lit by nearby lava read deep red,
// and only the cores of the largest pools approach yellow.
const LAVA_DULL = "0.45, 0.01, 0.0"
const LAVA_ORANGE = "1.0, 0.07, 0.005"
const LAVA_YELLOW = "1.0, 0.36, 0.05"
const LAVA_GLOW = 1.3

const SURFACE_PARS = `
varying vec3 vRbPosition;
varying vec3 vRbViewX;
varying vec3 vRbViewY;
varying vec3 vRbViewZ;
uniform samplerCube rbTerrainMap;
uniform float rbTerrainTexel;
uniform vec3 rbColor;
uniform vec3 rbDarkColor;
uniform vec3 rbIceColor;
`

const SURFACE_FRAGMENT = `
vec3 rbPoint = normalize(vRbPosition);
float rbEps = max(length(fwidth(vRbPosition)) * 1.2, rbTerrainTexel);
vec3 rbUp = abs(rbPoint.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
vec3 rbTangent = normalize(cross(rbUp, rbPoint));
vec3 rbBitangent = cross(rbPoint, rbTangent);
vec4 rbT = texture(rbTerrainMap, rbPoint);
float rbHx = texture(rbTerrainMap, rbPoint + rbTangent * rbEps).r - rbT.r;
float rbHy = texture(rbTerrainMap, rbPoint + rbBitangent * rbEps).r - rbT.r;
vec3 rbObjectNormal = normalize(rbPoint - (rbHx * rbTangent + rbHy * rbBitangent) / rbEps * ${RELIEF.toFixed(2)});
#ifdef RB_MOLTEN
float rbHeat = rbT.a;
vec3 rbSurface = mix(vec3(${CRUST_COLOR}), vec3(${RUST_COLOR}), rbT.b) * rbT.g * (1.0 - smoothstep(0.3, 0.6, rbHeat) * 0.9);
#else
vec3 rbSurface = mix(rbColor, rbDarkColor, rbT.b) * rbT.g;
rbSurface = mix(rbSurface, rbIceColor, rbT.a);
#endif
diffuseColor.rgb = rbSurface;
`

const EMISSIVE_FRAGMENT = `
#include <emissivemap_fragment>
#ifdef RB_MOLTEN
vec3 rbGlow = mix(vec3(${LAVA_DULL}), vec3(${LAVA_ORANGE}), smoothstep(0.1, 0.6, rbHeat));
rbGlow = mix(rbGlow, vec3(${LAVA_YELLOW}), smoothstep(0.7, 1.0, rbHeat));
totalEmissiveRadiance += rbGlow * pow(rbHeat, 1.5) * ${LAVA_GLOW.toFixed(2)};
#endif
`

const NORMAL_FRAGMENT = `
normal = normalize(mat3(vRbViewX, vRbViewY, vRbViewZ) * rbObjectNormal);
`

export function buildRockySurfaceMaterial(
	input: RockySurfaceInput,
): THREE.MeshStandardMaterial {
	const color = new THREE.Color(input.hex)
	const material = new THREE.MeshStandardMaterial({
		roughness: 1,
		metalness: 0,
	})
	if (input.define) material.defines = { [input.define]: "" }
	material.customProgramCacheKey = () => `rocky-body-surface-${input.define}`
	const uniforms = {
		rbTerrainMap: { value: input.terrainMap },
		rbTerrainTexel: { value: input.terrainTexel },
		rbColor: { value: color },
		rbDarkColor: { value: color.clone().multiply(input.darkTint) },
		rbIceColor: { value: ICE_COLOR },
	}
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, uniforms)
		shader.vertexShader = shader.vertexShader
			.replace(
				"#include <common>",
				"#include <common>\nvarying vec3 vRbPosition;\nvarying vec3 vRbViewX;\nvarying vec3 vRbViewY;\nvarying vec3 vRbViewZ;",
			)
			.replace(
				"#include <begin_vertex>",
				"#include <begin_vertex>\nvRbPosition = position;\nvRbViewX = normalMatrix[0];\nvRbViewY = normalMatrix[1];\nvRbViewZ = normalMatrix[2];",
			)
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", `#include <common>\n${SURFACE_PARS}`)
			.replace("#include <map_fragment>", SURFACE_FRAGMENT)
			.replace("#include <normal_fragment_maps>", NORMAL_FRAGMENT)
			.replace("#include <emissivemap_fragment>", EMISSIVE_FRAGMENT)
	}
	return material
}
