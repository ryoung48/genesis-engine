import * as THREE from "three"
import {
	TECTONIC_CLOUD_GLSL,
	TECTONIC_NOISE_GLSL,
} from "@/ui/genesis/renderer/tectonic-planet/glsl"
import type { TectonicCloudInput } from "@/ui/genesis/renderer/tectonic-planet/types"

const CLOUD_FRAGMENT = `
vec3 tpPoint = normalize(vTpPosition);
TpCloudSample tpCloud = tpClouds(tpPoint);
float tpShade = 0.78 + 0.22 * (1.0 - tpCloud.thickness);
diffuseColor = vec4(tpCloudColor * tpShade, tpCloud.coverage * 0.96 * tpCloudOpacity);
`

export function buildTectonicCloudMaterial(
	input: TectonicCloudInput,
): THREE.MeshStandardMaterial {
	const { palette, atmosphere, climateUniforms } = input
	const material = new THREE.MeshStandardMaterial({
		roughness: 1,
		metalness: 0,
		transparent: true,
		depthWrite: false,
	})
	material.customProgramCacheKey = () => "tectonic-planet-clouds"
	const uniforms = {
		...climateUniforms,
		tpCloudOffset: { value: palette.cloudOffset },
		tpStorms: { value: palette.storms },
		tpCloudCover: { value: atmosphere.cloudCover },
		tpCloudOpacity: { value: atmosphere.cloudOpacity },
		tpCloudColor: { value: palette.cloud },
	}
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, uniforms)
		shader.vertexShader = shader.vertexShader
			.replace(
				"#include <common>",
				"#include <common>\nvarying vec3 vTpPosition;",
			)
			.replace(
				"#include <begin_vertex>",
				"#include <begin_vertex>\nvTpPosition = position;",
			)
		shader.fragmentShader = shader.fragmentShader
			.replace(
				"#include <common>",
				`#include <common>\nvarying vec3 vTpPosition;\nuniform vec3 tpCloudColor;\nuniform float tpCloudOpacity;\n${TECTONIC_NOISE_GLSL}\n${TECTONIC_CLOUD_GLSL}`,
			)
			.replace("#include <map_fragment>", CLOUD_FRAGMENT)
	}
	return material
}
