import type * as THREE from "three"
import type { Text } from "troika-three-text"
import type { OrbitingStation } from "@/model/celestial/system/types"

export interface BuildStationOrbitsInput {
	stations: OrbitingStation[]
	showNames: boolean
	showMarkers: boolean
}

export interface StationOrbitLayout {
	// Scene units per group unit: the radius of the body the stations circle.
	unit: number
	orbitRadius: number
	size: number
	planeInclination: number
	periodDays: number
}

export interface PlacedStation {
	anchor: THREE.Group
	model: THREE.Group
	phase: number
	// [JUSTIFICATION] Only built when markers are shown.
	marker?: THREE.Sprite
	// [JUSTIFICATION] Label and leader are only built when names are shown.
	label?: Text
	leader?: THREE.Line
}

export interface StationOrbitState {
	group: THREE.Group
	layout(layout: StationOrbitLayout): void
	setDay(day: number): void
	updateForCamera(camera: THREE.PerspectiveCamera): void
	owns(object: THREE.Object3D): boolean
	focus(): { position: THREE.Vector3; radius: number }
	dispose(): void
}
