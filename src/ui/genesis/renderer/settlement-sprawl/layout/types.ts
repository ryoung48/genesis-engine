import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { Frame } from "@/ui/genesis/renderer/settlement-sprawl/frame/types"
import type {
	Outline,
	Run,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit/types"
import type { Entry } from "@/ui/genesis/renderer/settlement-sprawl/layout/entries/types"
import type { Form } from "@/ui/genesis/renderer/settlement-sprawl/layout/form/types"
import type { Hill } from "@/ui/genesis/renderer/settlement-sprawl/layout/hill/types"
import type {
	TownPath,
	TownPoint,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type { Site } from "@/ui/genesis/renderer/settlement-sprawl/layout/site/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

export interface PopulationParams {
	population: number
}

export type HouseKind =
	| LandKind
	| WonderKind
	| HarbourKind
	| WaymarkKind
	| DowntownKind
	| CivicKind
	| CampKind

/** Public buildings and grounds that only some cities have. */
export type CivicKind =
	| "theatre"
	| "bathhouse"
	| "university"
	| "park"
	| "shipyard"

/** What an army pitches where it waits. */
export type CampKind =
	| "tent"
	| "pavilion"
	| "campfire"
	| "standard"
	/** Spears stacked with a shield against them. */
	| "arms"

/** The skyscrapers of a modern city centre, in their several shapes. */
export type DowntownKind = "setback" | "slanted" | "needle"

export type HarbourKind =
	| "lighthouse"
	/** A ship lies out in the harbour, a skiff beside a jetty. */
	| "ship"
	| "skiff"
	/** Afloat on a river outside the town. */
	| "barge"

/** What stands alone in the country between the towns. */
export type WaymarkKind =
	| "watchtower"
	| "knoll"
	| "brow"
	| "terracedBrow"
	| "mine"
	| "winch"
	| "quarry"
	| "blocks"
	| "crane"
	| "signpost"
	| "wagon"
	| "caravanserai"
	| "barrow"
	| "mound"
	| "menhirs"
	| "ringStones"
	| "dolmen"
	| "runestone"
	| "statues"
	| "lookout"
	| "beacon"
	| "ruin"
	| "donjon"
	| "fishRack"
	| "shell"
	| "colonnade"
	| "brokenArch"
	| "rubble"
	| "stepRuin"
	| "brokenWall"
	| "hollow"
	| "sagged"
	| "chimney"
	| "brokenFence"
	| "snag"
	| "hulk"
	| "ribs"
	| "sunkBow"
	| "sunkMast"
	| "reef"
	| "flotsam"
	| "nets"
	| "beachedBoat"
	| "logs"
	| "stumps"
	| "sawmill"
	| "timberCart"
	| "headframe"
	| "adit"
	| "pit"
	| "cart"
	| "furnace"
	| "spoil"
	| "cliff"
	| "cutting"
	| "drums"
	| "crag"
	| "cell"
	| "tree"
	| "garden"
	| "tavern"
	| "stable"
	| "tent"
	| "khan"
	| "longBarrow"
	| "cairn"
	| "ringMound"
	| "trilithon"
	| "alignment"
	| "monolith"
	| "fallen"
	| "stela"
	| "deerStone"
	| "chorten"
	| "shipStones"
	| "greatStatue"
	| "rubble"
	| "scaffold"
	| TribalCampKind

/** What tribal camps are made of. */
export type TribalCampKind =
	| "hideRack"
	| "blackTent"
	| "felt"
	| "tipi"
	| "wigwam"
	| "roundHut"
	| "leafHut"
	| "palm"
	| "stoneShelter"
	| "reedHouse"
	| "reeds"
	| "snowHouse"
	| "sledge"
	| "horse"
	| "camel"
	| "cattle"
	| "goat"
	| "reindeer"
	| "llama"
	| "aFrame"
	| "beehiveHut"
	| "dugout"
	| "matTent"
	| "ridgeHut"
	| "barrelTent"
	| "palapa"
	| "booth"
	| "pitHouse"
	| "yakTent"
	| "fale"
	| "ramada"
	| "ridgeTent"
	| "leanTo"
	| "windbreak"
	| "brushHut"
	/** Stands in a camp layout for the home that its people build. */
	| "campHome"

/** One-of-a-kind sights, of which a world has one each at most. */
export type WonderKind =
	| "greatPyramid"
	| "colossus"
	| "greatLight"
	| "gardens"
	| "giantStatue"
	| "stoneCircle"
	| "greatTower"
	| "sphinx"
	| "sunPyramid"
	| "columnTemple"
	| "giantHeads"
	| "templeMountain"
	| "greatStupa"
	| "marbleTomb"
	| "greatPagoda"
	| "seaGate"
	| "spiralMinaret"
	| "horseman"
	| "leaningTower"
	| "greatDome"
	| "manyDomes"
	| "staveChurch"
	/** Those below never stood on Earth. */
	| "worldTree"
	| "giantBones"
	| "stoneHand"
	| "buriedGiant"
	| "armillary"
	| "greatBell"
	| "eternalFlame"
	| "crystalSpires"
	| "shellPalace"
	| "skyBridge"
	| "greatSundial"
	| "giantSword"
	| "skyStair"
	| "greatMask"
	| "stoneRing"
	| "greatHourglass"
	| "dragonPillar"
	| "hillArk"
	| "windHarp"
	| "lotusPalace"

/** What traders set out in a market: a stall, or a heap of goods. */
export type StallKind = "stall" | "wares"

export type MonumentKind =
	| "arena"
	| StallKind
	/** Stands in the market. */
	| "well"

export type LandKind =
	| MonumentKind
	| "gable"
	| "gableLeft"
	| "long"
	| "tall"
	| "terrace"
	| "church"
	| "cathedral"
	/** The one grand temple of a very large city. */
	| "greatTemple"
	| "market"
	| "belfry"
	| "keep"
	| "turret"
	| "spire"
	| "gate"
	| "field"
	| "fallow"
	| "orchard"
	| "windmill"
	| "watermill"
	| "abbey"

export type WayKind =
	| "street"
	/** A lesser street, along a terrace. */
	| "lane"
	/** Steps up to a citadel. */
	| "steps"
	/** A pen stroke that shades a slope or draws its edge. */
	| "slope"
	/** The skyline of a mountain. */
	| "ridge"
	/** The water of a canal, and its banks. */
	| "canal"
	| "canalBank"
	/** A short bridge that takes a street over a canal. */
	| "footbridge"
	/** A road between towns; the better kind joins two large ones. */
	| "road"
	| "highway"
	| "quay"
	/** A breakwater out into a harbour. */
	| "mole"
	| "pier"
	/** The narrow plank landing of a fishing village. */
	| "jetty"
	| "bridge"
	/** A low wall around the court of a monastery. */
	| "yardWall"
	| "wall"
	/** A wall seen from inside the town, with its battlements on the far edge. */
	| "farWall"
	| "greatWall"
	| "brokenWall"
	| "risingWall"
	/** What is left standing at the edge of a breach. */
	| "slightedWall"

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
	style: SettlementStyle
	wonder: WonderKind | null
	/** The shape it is known for, as some of Earth's cities are. */
	famed: "canal" | "mountain" | null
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

/** A spot that trees and the like should leave clear. */
export interface Clearing extends Spot {
	/** In radians. */
	reach: number
}

/** The stretch of a road that passes a town. */
export interface PassingRoad {
	/** Number of the road in its network. */
	id: number
	/** Place along the road of the first point here. */
	first: number
	points: Vec3[]
}

/** Where the open road stops at a town, and its streets take over. */
export interface RoadEnd {
	id: number
	/** Place along the road, in points. */
	along: number
	/** 1 where the open road lies further along, and -1 where it lies before. */
	out: 1 | -1
	spot: Spot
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
	roads: readonly PassingRoad[]
}

export interface CoversParams {
	at: Vec3
	margin: number
}

export interface NamePlace {
	/** How far it stands from the town's marker, across and up the view, in radians. */
	shift: TownPoint
	/** Ground under it. */
	spots: Vec3[]
}

export interface TownLayout {
	houses: House[]
	ways: Way[]
	/** Middle of the built ground, which water can push away from the town's own spot. */
	heart: Spot
	form: Form["kind"]
	/** Farthest wall or close-set house from the heart, in radians. */
	reach: number
	/** Places for the town's name, best first. */
	names: NamePlace[]
	/** Whether a place is inside the town's edge, or within some house widths of it. */
	covers: (params: CoversParams) => boolean
	/** Ground around the name, suburbs and farms that trees should leave clear. */
	outliers: Clearing[]
	roadEnds: RoadEnd[]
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
	/** Outlines of all the built ground, which twin towns have two of. */
	quarters: Outline[]
	form: Form
	hill: Hill | null
	/** Where the streets meet. */
	market: TownPoint
	/** Radius of the town before water reshapes it, in house widths. */
	radius: number
	/** Places where roads reach the edge of the town. */
	entries: Entry[]
	streets: TownPath[]
	roads: TownPath[]
	/** Older wall around the middle of a large city, which nothing is built on. */
	innerWall: TownPath
	/** Lines that nothing else is built across. */
	barriers: TownPath[]
	/** Ground taken by wonders out in the country. */
	grounds: Box[]
	/** Clear ground above the town for its name. */
	nameplate: Box
	roadEnds: PlannedEnd[]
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

export interface PlannedEnd extends Omit<RoadEnd, "spot"> {
	at: TownPoint
}

/** Upright room on the drawing, from the middle of its foot. */
export interface Box {
	foot: TownPoint
	width: number
	height: number
}

export interface ApproachParams {
	plan: Plan
	from: TownPoint
	/** Direction to leave in. */
	heading: TownPoint
}

export interface EnterParams {
	plan: Plan
	from: TownPoint
}

export interface JoinParams {
	plan: Plan
	entry: Entry
	/** Where the road now ends. */
	at: TownPoint
	/** Points of the road to leave out before it. */
	skip: number
}

export interface RunEntriesParams {
	plan: Plan
	run: Run
	/** The roads that come in along the run. */
	entries: readonly Entry[]
}

export interface DraftParams extends LayoutParams {
	form: Form
}

export interface Draft extends Frame {
	plan: Plan
}

export interface QuarterParams {
	plan: Plan
	/** The other half, for the road that leads over the bridge to it. */
	toward: TownPoint | null
}

export interface EmbankParams extends RunEntriesParams {
	toward: TownPoint | null
}

export interface LandingParams {
	plan: Plan
	/** End of the bridge from the other half. */
	landing: TownPoint
}

export interface GroundPlanParams {
	site: Site
	radius: number
}

export interface FinishParams extends Draft {
	ground: TownGround
	form: Form["kind"]
}

export interface ShareOutParams {
	near: Plan
	far: Plan
}

export interface HandOverParams {
	entry: Entry
	plan: Plan
}

export interface InnerCornersParams {
	plan: Plan
	share: number
}

export interface PlannedClearing {
	at: TownPoint
	reach: number
}
