import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { SprawlGround } from "@/ui/genesis/renderer/settlement-sprawl/ground/types"
import type {
	PassingRoad,
	RoadEnd,
	Spot,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

/** A road from end to end, as evenly spaced unit vectors. */
export interface Road {
	id: number
	points: Vec3[]
	/** Whether it is one of the busy roads. */
	major: boolean
}

export interface RoadTown {
	at: Vec3
	population: number
}

export interface NetworkParams {
	ground: SprawlGround
	towns: readonly RoadTown[]
}

/** A land route between two towns. */
export interface Link {
	regions: number[]
	length: number
}

export interface SmoothParams {
	points: readonly Vec3[]
	/** Bends smaller than this, in radians, are left out. */
	tolerance: number
}

export interface NearParams {
	at: Vec3
	/** In radians. */
	reach: number
}

export interface RoadNetwork {
	roads: readonly Road[]
	near: (params: NearParams) => PassingRoad[]
	/** Stretches of road by the tile that draws them. */
	stretches: ReadonlyMap<string, RoadStretch[]>
}

/** Part of a road, from one of its points to another. */
export interface RoadStretch {
	road: Road
	from: number
	to: number
}

export interface Bridge {
	from: Spot
	to: Spot
}

export interface ApartParams {
	from: Vec3
	to: Vec3
}

export interface PaveParams {
	/** Whether a place lies inside a town, whose streets take over there. */
	covered: (at: Vec3) => boolean
	/** Bridges built so far, which later roads share. New ones are added. */
	bridges: Bridge[]
	stretch: RoadStretch
	/** Where the towns near the stretch take over from its road. */
	ends: readonly RoadEnd[]
	heightAt: (at: Vec3) => number | null
}

/** One straight piece of open road or bridge. */
export interface Paving {
	kind: "road" | "highway" | "bridge"
	from: Spot
	to: Spot
	/** Distance of `from` along its road, in radians. */
	start: number
}

export interface OpenParams {
	k: number
	ends: readonly RoadEnd[]
}
