import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { WayOfLife } from "@/model/society/farming/types"
import type { SprawlGround } from "@/ui/genesis/renderer/settlement-sprawl/ground/types"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type {
	Clearing,
	House,
	LayoutParams,
	TownLayout,
	TownSite,
	Way,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type {
	Road,
	RoadNetwork,
} from "@/ui/genesis/renderer/settlement-sprawl/roads/types"
import type { Scene } from "@/ui/genesis/renderer/settlement-sprawl/waymarks/scenes/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

export type WaymarkTheme =
	| "inn"
	| "mine"
	| "castle"
	| "monastery"
	| "watchtower"
	| "quarry"
	| "mounds"
	| "stones"
	| "fishery"
	| "loggers"
	| "village"
	| "ruins"
	| "deserted"
	| "shipwreck"
	| "camp"

/** The kind of country a tribal camp is pitched in. */
export type CampLand =
	| "desert"
	| "steppe"
	| "savanna"
	| "jungle"
	| "woods"
	| "taiga"
	| "tundra"
	| "ice"
	| "highland"
	| "marsh"

/** How the people of a camp get their food. */
export type CampWay = Exclude<WayOfLife, "uninhabited">

/** A place in the country that something stands at, give or take a few houses. */
export interface Waymark {
	theme: WaymarkTheme
	at: Vec3
	/** The town whose people built it. */
	town: number
	seed: number
	/** [JUSTIFICATION] Only camps and hill villages are built after the land they stand on. */
	land?: CampLand
}

type WaymarkTown = Pick<TownSite, "at" | "population"> & { id: number }

export interface FindParams {
	ground: SprawlGround
	towns: readonly WaymarkTown[]
	roads: RoadNetwork
}

/** A road with the region under each of its points. */
export interface CharteredRoad extends Road {
	regions: readonly number[]
}

export interface SettleParams
	extends Pick<TownSite, "pole" | "stretch">,
		Omit<LayoutParams, "town"> {
	waymark: Waymark
	style: SettlementStyle
	/** [JUSTIFICATION] Only camps depend on how their people live. */
	way?: CampWay
	/** The towns near enough to be in its way. */
	towns: readonly TownLayout[]
}

/** A waymark as it is drawn. */
export interface SettledWaymark {
	houses: House[]
	ways: Way[]
	clearing: Clearing
}

export interface RoomParams {
	foot: TownPoint
	scene: Scene
}

export interface WallParams {
	built: Scene["wall"]
	from: TownPoint
	to: TownPoint
}

export interface LandingParams {
	/** Middle of the village. */
	middle: TownPoint
	isWater: (point: TownPoint) => boolean
}

export interface AdriftParams {
	scene: Scene
	/** Whether open water lies under a point. */
	isWater: (point: TownPoint) => boolean
	/** Which way to look first, in radians. */
	spun: number
}

/** Where the boats of a village lie. */
export interface Landing {
	jetty: readonly [from: TownPoint, to: TownPoint]
	boats: readonly TownPoint[]
}

export interface OutlookParams {
	region: number
	/** How far toward the next region at sea. */
	share: number
}

export interface StakeParams {
	theme: Exclude<WaymarkTheme, "camp">
	region: number
	at: Vec3
}

export interface SurroundParams {
	region: number
	/** In radians. */
	reach: number
	visit: (region: number) => void
}

/** The nearest town to each region, with how far off it is; regions beyond every town's reach have none. */
export interface Neighbourhood {
	town: Int32Array
	away: Float64Array
}
