import type * as THREE from "three"

export type CubeBakePrecision = "float" | "half"

export type CubeBakeTargetInput = {
	faceSize: number
	precision: CubeBakePrecision
}

export type CubeBakePass = {
	renderer: THREE.WebGLRenderer
	material: THREE.ShaderMaterial
	target: THREE.WebGLCubeRenderTarget
}

export type CubeBakeScene = {
	scene: THREE.Scene
	camera: THREE.Camera
	dispose: () => void
}

export type CubeBakeRender = CubeBakePass & CubeBakeScene
