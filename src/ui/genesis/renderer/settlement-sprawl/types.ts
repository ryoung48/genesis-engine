import type * as THREE from "three"
import type { WarDamage } from "@/model/history/record/war-damage/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { SerializedNetwork } from "@/model/worker-protocol/types"
import type { createMapProjection } from "@/ui/genesis/renderer/map-projection"
import type { Barge } from "@/ui/genesis/renderer/settlement-sprawl/barges/types"
import type { Country } from "@/ui/genesis/renderer/settlement-sprawl/camps/types"
import type { Era } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/types"
import type { SprawlGround } from "@/ui/genesis/renderer/settlement-sprawl/ground/types"
import type {
	House,
	Spot,
	TownLayout,
	TownSite,
	Way,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type { RoadNetwork } from "@/ui/genesis/renderer/settlement-sprawl/roads/types"
import type { Waymark } from "@/ui/genesis/renderer/settlement-sprawl/waymarks/types"
import type { SprawlClearing } from "@/ui/genesis/renderer/town-clearings/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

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
	/** Null where nothing is known of who holds the land. */
	country: Country | null
	renderer: THREE.WebGLRenderer
	/** Read when the houses are first built, which is later than this call. */
	ground: () => SprawlGround
	/** The world's tech level, which decides what its towns build. */
	techLevel: number
	/** By province; read afresh whenever a tile is built. */
	damage: () => ReadonlyMap<number, WarDamage>
	requestRender: () => void
}

export type Place = readonly [number, number, number]

export interface PlacedHouse extends House {
	position: Place
	era: Era
	style: SettlementStyle
}

/** What a way is made of, where that differs from a gabled town: a wall of logs, a jetty of stone, or one on posts. */
export type WayCraft = "usual" | "logs" | "stumps" | "stone" | "posts"

export interface PlacedWay {
	kind: Way["kind"]
	outlying: boolean
	from: Place
	to: Place
	/** Distance of `from` along a road, in house widths, which keeps its dashes even. */
	start: number
	craft: WayCraft
}

type PlacedBarge = PlacedHouse & Barge

export interface PlacedSprawl {
	houses: PlacedHouse[]
	barges: PlacedBarge[]
	ways: PlacedWay[]
	/** Ground around what stands apart from any town. */
	clearings: SprawlClearing[]
}

export interface SprawlTown extends TownSite {
	marker: THREE.Object3D
	id: number
	style: SettlementStyle
}

/** What has been laid out on one land, for one set of towns and trade routes. */
export interface KnownGround {
	key: string
	network: SerializedNetwork | null
	roads: RoadNetwork
	waymarks: ReadonlyMap<string, Waymark[]>
	layouts: Map<string, TownLayout>
}

export interface KnownGroundParams {
	ground: SprawlGround
	towns: readonly SprawlTown[]
}

export interface SprawlBuilderParams {
	group: THREE.Group
	view: SprawlView
	techLevel: number
	ground: SprawlGround
	country: Country | null
	damage: AddSprawlParams["damage"]
}

/** A tile being built: `sprawl` fills up as `steps` are taken. */
export interface SprawlBuild {
	sprawl: PlacedSprawl
	steps: Generator<void, void>
}

export interface SprawlBuilder {
	/** Every tile that has anything on it. */
	tiles: string[]
	build: (tile: string) => SprawlBuild
	place: (spot: Spot) => Place
	/** The state of war damage on a tile, which changes when it must be rebuilt. */
	scars: (tile: string) => string
}

export interface AddTownParams {
	rank: number
	sprawl: PlacedSprawl
}

export interface AddWaymarkParams {
	waymark: Waymark
	sprawl: PlacedSprawl
}

export interface CraftParams {
	kind: Way["kind"]
	style: SettlementStyle
}

export type Projection = ReturnType<typeof createMapProjection>

export interface StretchParams {
	projection: Projection | null
	at: Vec3
}

export interface ApartParams {
	from: Vec3
	to: Vec3
}

export interface WithinParams {
	laid: TownLayout
	at: Vec3
	/** In radians. */
	reach: number
}

export interface InViewParams {
	centre: THREE.Vector3
	object: THREE.Object3D
	camera: THREE.PerspectiveCamera | THREE.OrthographicCamera
	flat: boolean
}

export interface FillParams {
	tile: string
	sprawl: PlacedSprawl
}

export interface SprawlJob extends SprawlBuild {
	tile: string
	centre: THREE.Vector3
	/** The damage it is being built with. */
	scars: string
	/** What is on screen of it so far, and how many houses that holds. */
	part: THREE.Mesh | null
	houses: number
}
