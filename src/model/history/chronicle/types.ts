import type { SteeringTargets } from "@/model/history/chronicle/steering/types"
import type { DrawTable } from "@/model/history/sim/nations/government/types"
import type { SharedRng } from "@/model/shared/random/rng"

export type ChronicleEventKind =
	| "owner"
	| "birth"
	| "death"
	| "attitude"
	| "alliance-start"
	| "alliance-end"
	| "vassal-start"
	| "vassal-end"
	| "colony-start"
	| "colony-end"
	| "war-start"
	| "war-end"
	| "government"

export type WarOutcome = "annexed" | "transfer" | "vassalized" | "inconclusive"

export interface ChronicleGraph {
	count: number
	adjOffset: Int32Array
	adjList: Int32Array
	units: Float64Array
	landmassId: Int32Array
	waterAccess: Uint8Array
	maturity: Float32Array
	capacity: Float64Array[]
	provinceSeeds: Int32Array
	r_xyz: Float32Array
	maxSpreadRad: number
}

export interface ChronicleAnchor {
	year: number
	leaderLevel: number
	countTarget: number
	shares: number[]
}

export interface ChronicleConfig {
	stepYears: number
	secessionShare: number
}

interface ChronicleRealms {
	count: number
	alive: number[]
	seat: number[]
	area: number[]
	provinces: number[]
	overlord: number[]
	tie: number[]
	subjects: number[]
	government: number[]
}

export interface ChronicleState {
	year: number
	owner: Int32Array
	realms: ChronicleRealms
	living: number
	hist: Float64Array
	ownedTotal: number
	familyCounts: number[]
	pairEdges: Map<number, number>
	attitudes: Map<number, number>
	alliances: Set<number>
}

export interface ChronicleEvent {
	kind: ChronicleEventKind
	date: number
	a: number
	b: number
	c: number
}

export interface ChronicleLog {
	startYear: number
	stepYears: number
	kinds: number[]
	dates: number[]
	a: number[]
	b: number[]
	c: number[]
	groups: number[]
	stepStart: number[]
	group: number
	atomicDepth: number
}

interface ChronicleCheckpoint {
	step: number
	state: ChronicleState
}

export interface ChronicleRuntime {
	random: () => number
	rng: SharedRng
	order: number[]
	cursor: number
	open: number[]
	government: DrawTable | null
}

export interface Chronicle {
	graph: ChronicleGraph
	seed: number
	config: ChronicleConfig
	anchors: ChronicleAnchor[]
	statehoodYear: Float64Array
	colonialYear: number
	state: ChronicleState
	log: ChronicleLog
	checkpoints: ChronicleCheckpoint[]
	runtime: ChronicleRuntime
}

export interface RunChronicleParams {
	graph: ChronicleGraph
	statehoodYear: Float64Array
	anchors: ChronicleAnchor[]
	colonialYear: number
	seed: number
	config: ChronicleConfig
	untilYear: number
}

export interface ExtendChronicleParams {
	chronicle: Chronicle
	statehoodYear: Float64Array
	anchors: ChronicleAnchor[]
	untilYear: number
}

export interface StateAtParams {
	chronicle: Chronicle
	year: number
}

interface ColonyBudget {
	held: number
	budget: number
}

export interface StepContext {
	chronicle: Chronicle
	start: number
	dt: number
	targets: SteeringTargets
	colony: ColonyBudget
	capacity: Float64Array
	realmCapacity: Map<number, number>
}

export interface LandOrderParams {
	statehoodYear: Float64Array
}

export interface AdvanceParams {
	chronicle: Chronicle
}

export interface RunUntilParams {
	chronicle: Chronicle
	untilYear: number
}
