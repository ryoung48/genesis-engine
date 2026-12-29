import type * as THREE from "three"
import type {
	NearGround,
	SharedUniforms,
} from "@/ui/genesis/local-terrain/scene/levels/types"

export type PlantKind = "tree" | "clump" | "bush" | "stone" | "grass"

// Plants of one size, in a ring around the middle of the view
export interface PlantRing {
	kind: PlantKind
	// Cells for one lattice point, about 0.2 km, with at most one plant each
	perPoint: number
	// Cells along a side of the square they are looked for in
	side: number
	// Nearest and farthest they are drawn, in km
	range: readonly [number, number]
	// Points around a crown and from its foot to its top
	shape: readonly [number, number]
	// Sprays of leaves around a crown
	leaves: number
	// Drawn only while the camera is this close to what it looks at, in km
	within: number
	// Height of a blade of grass, in m
	blade: number
}

export interface PlantsParams {
	renderer: THREE.WebGLRenderer
	scene: THREE.Scene
	rings: readonly PlantRing[]
	shared: SharedUniforms
	near: NearGround
}

export interface PlantsView {
	// Where the camera looks or stands, in lattice points
	at: THREE.Vector2
	distanceKm: number
	// True once the ground under the plants has been drawn again
	redrawn: boolean
}

export interface ScenePlants {
	place: (view: PlantsView) => void
	// Forgets where the plants of the last scenery stood
	reset: () => void
	dispose: () => void
}
