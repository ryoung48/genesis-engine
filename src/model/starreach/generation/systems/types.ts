import type { FixedSystem } from "@/model/starreach/generation/special/cluster/types" // M25
import type { SharedRng } from "@/model/shared/random/rng"
import type { HyperlaneGraph } from "@/model/starreach/generation/hyperlanes/types"
import type { SystemPositions } from "@/model/starreach/generation/placement/types"
import type {
	PlanetClass,
	Range,
	SpecialBodyOps,
	StarClass,
	SystemTemplate,
	TemplateEntry,
	TemplateMoon,
	TemplatePlanet,
} from "@/model/starreach/tables/types"

export type BandedClass = PlanetClass & {
	// [JUSTIFICATION] asteroid and star classes have no orbit band in the generated table
	minDistanceFromSun?: number
	// [JUSTIFICATION] see minDistanceFromSun
	maxDistanceFromSun?: number
	// [JUSTIFICATION] asteroid and star classes have no moon size in the generated table
	moonSize?: Range
}

export type SystemsConfig = {
	guaranteedColonies: number
	colonizablePlanetOdds: number
	numNebulas: number
	nebulaSize: number
	nebulaMinDist: number
}

export type SystemBelt = { type: string; radius: number }

export type Nebula = { x: number; y: number; radius: number }

export type BodyTable = {
	count: number
	system: Int32Array
	parent: Int32Array
	classId: string[]
	size: Uint8Array
	orbit: Float32Array
	angle: Float32Array
	ring: Uint8Array
	moons: Uint8Array
	primaryStar: Uint8Array
	homeEmpire: Int16Array
	guaranteed: Uint8Array
	noBlockers: Uint8Array
	noFeatures: Uint8Array
}

export type SystemTable = {
	count: number
	firstBody: Int32Array
	bodyCount: Int32Array
	starClass: string[]
	template: string[]
	inNebula: Uint8Array
	homeEmpire: Int16Array
	neighborOf: Int16Array
	belts: SystemBelt[][]
	madeBodies: Record<string, number[]>
	specialOps: Record<number, SpecialBodyOps>
}

export type SystemContents = {
	bodies: BodyTable
	systems: SystemTable
	nebulas: Nebula[]
}

export type GenerateSystemsParams = {
	config: SystemsConfig
	positions: SystemPositions
	graph: HyperlaneGraph
	homes: Int32Array
	idealClasses: readonly string[]
	homeTemplates: readonly string[]
	fixed: readonly FixedSystem[] // M25
	rng: SharedRng
}

export type SystemAssignment = {
	template: string[]
	homeEmpire: Int16Array
	neighborOf: Int16Array
	guaranteedRank: Uint8Array
}

export type AssignNeighborsParams = {
	config: SystemsConfig
	graph: HyperlaneGraph
	homes: Int32Array
	homeTemplates: readonly string[]
	rng: SharedRng
}

export type ResolveNeighborsParams = {
	assignment: SystemAssignment
	config: SystemsConfig
	graph: HyperlaneGraph
	rng: SharedRng
	source: number
	empire: number
	entries: readonly TemplateEntry[]
}

export type FindNeighborParams = {
	assignment: SystemAssignment
	graph: HyperlaneGraph
	rng: SharedRng
	source: number
	jumps: Range
}

export type PlaceNebulasParams = {
	config: SystemsConfig
	positions: SystemPositions
	rng: SharedRng
}

export type BodyDraft = {
	system: number
	parent: number
	classId: string
	size: number
	orbit: number
	angle: number
	ring: boolean
	moons: number
	primaryStar: boolean
	homeEmpire: number
	guaranteed: number
	noBlockers: boolean
	noFeatures: boolean
	// [JUSTIFICATION] M24: only special-system template entries carry init_effect results
	ops?: SpecialBodyOps
}

export type SystemDraft = {
	bodies: BodyDraft[]
	starClass: string
	belts: SystemBelt[]
}

export type BuildSystemParams = {
	config: SystemsConfig
	template: SystemTemplate
	system: number
	empire: number
	guaranteedRank: number
	idealClass: string
	rng: SharedRng
}

export type PackResult = {
	bodies: BodyTable
	systems: SystemTable
}

export type BuildScope = {
	config: SystemsConfig
	system: number
	starClass: StarClass
	empire: number
	guaranteedRank: number
	idealClass: string
	rng: SharedRng
	draft: SystemDraft
	starsPlaced: number
}

export type PlaceBodyParams = {
	scope: BuildScope
	entry: TemplatePlanet | TemplateMoon
	pickRadius: number
	orbit: number
	host: number
}

export type PlaceSatellitesParams = {
	scope: BuildScope
	entry: TemplatePlanet
	host: number
	pickRadius: number
}

export type PickClassParams = {
	config: SystemsConfig
	marker: string | null
	classList: readonly string[]
	radius: number
	starClass: StarClass
	idealClass: string
	moon: boolean
	rng: SharedRng
}

export type ClassPoolParams = {
	config: SystemsConfig
	marker: string | null
	radius: number
	starClass: StarClass
	moon: boolean
}

export type PickStarParams = {
	template: SystemTemplate
	rng: SharedRng
}

export type PickTemplateParams = {
	templates: readonly SystemTemplate[]
	rng: SharedRng
}

export type RangeRollParams = {
	rng: SharedRng
	range: Range
}

export type BodySizeParams = {
	planetClass: BandedClass
	fixed: Range | undefined
	moon: boolean
	rng: SharedRng
}

export type PackParams = {
	drafts: readonly SystemDraft[]
	assignment: SystemAssignment
	template: readonly string[]
	inNebula: Uint8Array
}

export type NebulaFlagParams = {
	positions: SystemPositions
	nebulas: readonly Nebula[]
}

export type BodyContextParams = {
	contents: SystemContents
	body: number
}


export type SystemPlanetsParams = {
	contents: Pick<SystemContents, "bodies" | "systems">
	system: number
} // M45

export type DraftSystemParams = {
	template: string
	system: number
	empire: number
	idealClass: string
	rng: SharedRng
}

export type PackOneParams = {
	draft: SystemDraft
	template: string
	empire: number
	inNebula: boolean
}

export type NebulaAtParams = {
	nebulas: readonly Nebula[]
	x: number
	y: number
}
