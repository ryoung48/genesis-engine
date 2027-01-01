import type * as THREE from "three"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { SprawlGround } from "@/ui/genesis/renderer/settlement-sprawl/ground/types"
import type {
	House,
	Spot,
	TownLayout,
	Way,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

export type SprawlView =
	| { kind: "globe"; raised: boolean }
	| {
			kind: "map"
			centerLongitudeDeg: number
			projectionLatitudeDeg: number
	  }

export interface AddSprawlParams {
	/** The settlement markers, already drawn as towns. */
	group: THREE.Group
	view: SprawlView
	renderer: THREE.WebGLRenderer
	/** Read when the houses are first built, which is later than this call. */
	ground: () => SprawlGround
}

export type Place = readonly [number, number, number]

export interface PlacedHouse extends House {
	position: Place
}

export interface PlacedWay {
	kind: Way["kind"]
	outlying: boolean
	from: Place
	to: Place
}

export interface PlacedSprawl {
	houses: PlacedHouse[]
	ways: PlacedWay[]
}

export type KnownLayouts = Map<string, TownLayout>

export interface SprawlGeometryParams {
	group: THREE.Group
	view: SprawlView
	ground: SprawlGround
}

export interface TakenGround {
	heart: Spot
	reach: number
}

export interface CrowdedParams {
	taken: readonly TakenGround[]
	at: Vec3
	/** Room wanted around the place, in radians. */
	reach: number
}
