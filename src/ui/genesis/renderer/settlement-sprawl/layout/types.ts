import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { Outline } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit/types"
import type {
	TownPath,
	TownPoint,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type { Site } from "@/ui/genesis/renderer/settlement-sprawl/layout/site/types"

export interface PopulationParams {
	population: number
}

export type HouseKind =
	| "gable"
	| "gableLeft"
	| "long"
	| "tall"
	| "church"
	| "keep"
	| "turret"
	| "spire"
	| "gate"
	| "boat"
	| "field"

export type WayKind =
	| "street"
	| "road"
	| "quay"
	/** A breakwater out into a harbour. */
	| "mole"
	| "pier"
	| "bridge"
	| "wall"
	/** A wall seen from inside the town, with its battlements on the far edge. */
	| "farWall"

export interface TownGround {
	/** Whether there is no water at all within reach of the town. */
	dry: boolean
	/** Height of the ground at a spot, or null in water. */
	heightAt: (at: Vec3) => number | null
}

export interface TownSite {
	/** Unit vector of the town. */
	at: Vec3
	/** Unit vector that the view has at its top. */
	pole: Vec3
	/** How much wider than it is the view draws the ground here. */
	stretch: number
	population: number
	isCapital: boolean
	walled: boolean
	/** Tells one town's streets from another's. */
	seed: number
}

export interface Spot {
	/** Unit vector of the spot. */
	at: Vec3
	elevation: number
}

export interface House extends Spot {
	kind: HouseKind
	/** Width against that of an ordinary house. */
	size: number
	/** Whether it stands outside the town itself, and shows only from closer. */
	outlying: boolean
}

/** One straight piece of a wall, street or the like. */
export interface Way {
	kind: WayKind
	from: Spot
	to: Spot
	outlying: boolean
}

export interface LayoutParams {
	town: TownSite
	ground: TownGround
}

export interface TownLayout {
	houses: House[]
	ways: Way[]
	/** Middle of the built ground, which water can push away from the town's own spot. */
	heart: Spot
	/** Farthest wall or close-set house from the heart, in radians. */
	reach: number
	/** How far the town rises up the view from its marker, in radians. */
	rise: number
	/** Ground around the suburbs and farms that trees should leave clear. */
	outliers: Spot[]
}

export interface WalledParams {
	isCapital: boolean
	population: number
	techLevel: number
}

export interface Plan {
	town: TownSite
	site: Site
	outline: Outline
	roll: () => number
	/** Radius of the town before water reshapes it, in house widths. */
	radius: number
	streets: TownPath[]
	roads: TownPath[]
	marks: PlannedHouse[]
	ways: PlannedWay[]
}

export interface PlannedHouse {
	foot: TownPoint
	kind: HouseKind
	size: number
	outlying: boolean
}

export interface PlannedWay {
	kind: WayKind
	path: TownPath
	outlying: boolean
}

export interface ApproachParams {
	plan: Plan
	from: TownPoint
	/** Direction to leave in. */
	heading: TownPoint
}
