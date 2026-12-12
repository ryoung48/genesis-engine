import * as THREE from "three"
import type {
	CubeBakePass,
	CubeBakeRender,
	CubeBakeScene,
	CubeBakeTargetInput,
} from "@/ui/genesis/renderer/cube-bake/types"

const EQUIRECT_FACE = -1

const VERTEX = `
varying vec2 vBakeUv;
void main() {
	vBakeUv = uv;
	gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

const DIRECTION_GLSL = `
uniform int bakeFace;
varying vec2 vBakeUv;

vec3 bakeDirection() {
	if (bakeFace < 0) {
		float latitude = (vBakeUv.y - 0.5) * 3.14159265;
		float longitude = vBakeUv.x * 6.2831853;
		return normalize(vec3(cos(latitude) * cos(longitude), sin(latitude), cos(latitude) * sin(longitude)));
	}
	vec2 st = vBakeUv * 2.0 - 1.0;
	if (bakeFace == 0) return normalize(vec3(1.0, -st.y, -st.x));
	if (bakeFace == 1) return normalize(vec3(-1.0, -st.y, st.x));
	if (bakeFace == 2) return normalize(vec3(st.x, 1.0, st.y));
	if (bakeFace == 3) return normalize(vec3(st.x, -1.0, -st.y));
	if (bakeFace == 4) return normalize(vec3(st.x, -st.y, 1.0));
	return normalize(vec3(-st.x, -st.y, -1.0));
}
`

function createTarget(input: CubeBakeTargetInput): THREE.WebGLCubeRenderTarget {
	return new THREE.WebGLCubeRenderTarget(input.faceSize, {
		type: input.precision === "float" ? THREE.FloatType : THREE.HalfFloatType,
		depthBuffer: false,
		generateMipmaps: true,
		minFilter: THREE.LinearMipmapLinearFilter,
		magFilter: THREE.LinearFilter,
	})
}

function material(
	parameters: THREE.ShaderMaterialParameters,
): THREE.ShaderMaterial {
	return new THREE.ShaderMaterial({
		...parameters,
		uniforms: { ...parameters.uniforms, bakeFace: { value: EQUIRECT_FACE } },
		vertexShader: VERTEX,
	})
}

function scene(bakeMaterial: THREE.ShaderMaterial): CubeBakeScene {
	const geometry = new THREE.PlaneGeometry(2, 2)
	const bakeScene = new THREE.Scene()
	bakeScene.add(new THREE.Mesh(geometry, bakeMaterial))
	return {
		scene: bakeScene,
		camera: new THREE.Camera(),
		dispose: () => {
			geometry.dispose()
			bakeMaterial.dispose()
		},
	}
}

function renderFaces(input: CubeBakeRender): void {
	const previous = input.renderer.getRenderTarget()
	for (let face = 0; face < 6; face++) {
		input.material.uniforms.bakeFace!.value = face
		input.renderer.setRenderTarget(input.target, face)
		input.renderer.render(input.scene, input.camera)
	}
	input.material.uniforms.bakeFace!.value = EQUIRECT_FACE
	input.renderer.setRenderTarget(previous)
}

async function bake(input: CubeBakePass): Promise<void> {
	const bakeScene = scene(input.material)
	await input.renderer.compileAsync(bakeScene.scene, bakeScene.camera)
	renderFaces({ ...input, ...bakeScene })
	bakeScene.dispose()
}

export const CUBE_BAKE = {
	directionGlsl: DIRECTION_GLSL,
	createTarget,
	material,
	scene,
	renderFaces,
	bake,
}
