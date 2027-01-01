import type { Vec3 } from "@/model/shared/math/vec3/types"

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

export interface TownSite {
	/** Unit vector of the town. */
	at: Vec3
	population: number
	isCapital: boolean
	/** Tells one town's streets from another's. */
	seed: number
}

export interface House {
	/** Unit vector of the house. */
	at: Vec3
	kind: HouseKind
	/** Whether it stands outside the town itself, and shows only from closer. */
	outlying: boolean
	elevation: number
}

export interface LayoutParams {
	town: TownSite
	/** Height of the ground a house would stand on, or null where none can stand. */
	ground: (at: Vec3) => number | null
}
