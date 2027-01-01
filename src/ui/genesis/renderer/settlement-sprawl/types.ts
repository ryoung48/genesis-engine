import type * as THREE from "three"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type {
	House,
	TownLayout,
	WallStretch,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type { RiverData } from "@/ui/genesis/renderer/types"

export interface SprawlGround {
	world: SerializedGenesisWorld
	/** Houses keep out of these; null where no rivers are drawn. */
	rivers: RiverData | null
}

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

export interface PlacedHouse extends House {
	position: readonly [number, number, number]
}

export interface PlacedWall {
	from: readonly [number, number, number]
	to: readonly [number, number, number]
}

export interface PlacedSprawl {
	houses: PlacedHouse[]
	walls: PlacedWall[]
}

export interface PlaceParams {
	at: WallStretch["from"]
	elevation: number
}

export type KnownLayouts = Map<string, TownLayout>

export interface SprawlGeometryParams {
	group: THREE.Group
	view: SprawlView
	ground: SprawlGround
}

export interface WaterStretch {
	from: Vec3
	to: Vec3
	/** Half the water's width, in radians. */
	half: number
}

export interface StretchDistanceParams {
	at: Vec3
	stretch: WaterStretch
}

export interface HouseGeometryParams {
	view: SprawlView
	houses: PlacedHouse[]
}
