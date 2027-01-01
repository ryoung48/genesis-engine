import type * as THREE from "three"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type { SprawlView } from "@/ui/genesis/renderer/settlement-sprawl/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

export interface PlaceShipsParams {
	world: SerializedGenesisWorld
	/** Style of each province's towns. */
	styles: readonly SettlementStyle[]
	view: SprawlView
	/** The sea routes as drawn, six numbers to a line. */
	lanes: Float32Array
}

export interface Ship {
	/** Where its hull meets the route, in the scene. */
	at: THREE.Vector3
	style: SettlementStyle
	/** Whether it sails to the left. */
	back: boolean
	/** Distance to the nearest ship shown before it or with it, in radians. */
	apart: number
}

/** A ship that could be at one place along a route. */
export interface Berth {
	unit: THREE.Vector3
	rank: number
	style: SettlementStyle
	back: boolean
}

export interface Sighting extends Omit<Ship, "apart"> {
	unit: Vec3
	/** Open water around it, in radians. */
	room: number
}

export interface SnapParams {
	point: THREE.Vector3
	lanes: Float32Array
}
