import type * as THREE from "three"
import type { SceneFrame } from "@/ui/genesis/local-terrain/scene/frame/types"

// One square of ground around a point. Levels lie inside each other, each finer than the one around it
export interface LevelSpec {
	// Lattice points across, or null for the whole surroundings
	across: number | null
	texels: number
	// Mesh squares along a side
	squares: number
	// Drawn only while the camera is this close to what it looks at, in km
	within: number
}

export interface LevelsParams {
	renderer: THREE.WebGLRenderer
	scene: THREE.Scene
	specs: readonly LevelSpec[]
	shared: SharedUniforms
}

export type SharedUniforms = Record<string, THREE.IUniform>

export interface Level {
	spec: LevelSpec
	mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
	center: THREE.Vector2
	across: THREE.IUniform<number>
	finer: THREE.IUniform<THREE.Vector3>
	water: THREE.WebGLRenderTarget
	ground: THREE.WebGLRenderTarget
	light: THREE.WebGLRenderTarget
	passes: Record<LevelPass, THREE.ShaderMaterial>
	drawn: boolean
}

export type LevelPass = "water" | "ground" | "light"

export interface LevelsView {
	frame: SceneFrame
	// Where the camera looks, in lattice points from the corner of the surroundings, and how far away it is in km
	at: THREE.Vector2
	distanceKm: number
}

export interface SceneLevels {
	// Hands over the river pieces of a new scenery and forgets every level
	reset: (rivers: THREE.InstancedBufferGeometry) => void
	// Draws the next level that is missing or has fallen behind the camera, and says whether one was
	refresh: (view: LevelsView) => boolean
	dispose: () => void
}

export interface TargetParams {
	size: number
	type: THREE.TextureDataType
}
