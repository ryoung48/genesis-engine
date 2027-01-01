import type { FleetFrame } from "@/model/history/record/campaign/fleets/types"
import type { March } from "@/model/history/record/campaign/march/types"
import type { RaidFrame } from "@/model/history/record/campaign/raids/types"
import type {
	Crossing,
	RaidRecord,
	SiegeRecord,
	WarRecord,
} from "@/model/history/record/types"
import type { WorldFrame } from "@/model/history/world-frame/types"
import type { SphereMesh } from "@/model/mesh/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export type ArmyState =
	| "resting"
	| "marching"
	| "sailing"
	| "fighting"
	| "besieging"

export type WarSide = "attacker" | "defender"

export type ArmyRole = "attacking" | "defending" | "none"

export interface CampaignGeometry {
	adjOffset: Int32Array
	adjList: Int32Array
	// Per adjacency entry, 1 when the provinces share a land border.
	landLink: Uint8Array
	// Cell each province's army stands on, and the water cell of its harbour.
	seeds: Int32Array
	ports: Int32Array
	mesh: Pick<SphereMesh, "adjOffset" | "adjList" | "r_xyz">
	isLand: Uint8Array
	planetRadiusKm: number
	// Cell paths found so far; null where there is none.
	paths: Map<string, number[] | null>
}

export interface GeometryParams {
	world: SerializedGenesisWorld
	planetRadiusKm: number
}

export interface ArmyAlly {
	nation: number
	rebel: boolean
}

export interface AlliesParams {
	war: WarRecord
	lead: number
	nations: readonly number[]
	rebels: readonly number[]
}

export interface Foothold {
	held: number
	facing: number
}

export interface FootholdParams {
	frame: WorldFrame
	occupiers: readonly number[]
	owners: readonly number[]
	geometry: CampaignGeometry
}

export interface ArmyFrame {
	warId: number
	nation: number
	side: WarSide
	// Its realm's capital province, or another it holds; -1 when it holds none.
	home: number
	state: ArmyState
	// Its part in the engagement on display: the side that attacked or besieged, or the side that held.
	role: ArmyRole
	position: Vec3
	soldiers: number
	// Province being fought over or besieged; -1 when there is none.
	site: number
	// Losses in the battle or siege clash on display; 0 otherwise.
	losses: number
	// Siege phase, counted from 1; 0 outside a siege.
	phase: number
	// Whether this army is the garrison inside a besieged site.
	garrison: boolean
	// Whether it is aboard its fleet.
	afloat: boolean
	// Whether its realm fights the crown in a rebellion or throne war.
	rebel: boolean
	// Realms with mobilized troops fighting beside it, largest first; counted in its soldiers.
	allies: ArmyAlly[]
}

export interface ArmiesAtParams {
	wars: WarRecord[]
	raids: RaidRecord[]
	frame: WorldFrame
	timeMs: number
	geometry: CampaignGeometry
}

export interface CampaignFrame {
	armies: ArmyFrame[]
	fleets: FleetFrame[]
	raids: RaidFrame[]
}

export interface HomeParams {
	frame: WorldFrame
	nation: number
}

export interface Engagement {
	// A convoy is an army caught at sea by the enemy's fleet.
	kind: "battle" | "siege" | "convoy"
	timeMs: number
	endTimeMs: number
	site: number
	// The side that attacked or besieged.
	initiative: WarSide
	// Null while a siege is still running.
	winner: WarSide | null
	// Soldiers each side brought, and those it has left.
	brought: Record<WarSide, number>
	soldiers: Record<WarSide, number>
	losses: Record<WarSide, number>
	// How the side with the initiative crossed the sea; null when it walked.
	crossing: Crossing | null
	// Troops of the side that held a siege that stay outside its walls; 0 in battles.
	field: number
	clashes: Clash[]
}

export interface Clash {
	timeMs: number
	losses: Record<WarSide, number>
}

export interface SideParams {
	war: WarRecord
	side: WarSide
	nation: number
	rebel: boolean
	allies: ArmyAlly[]
	// Province to wait on before the first engagement; -1 for its home.
	start: number
	engagements: Engagement[]
	frame: WorldFrame
	timeMs: number
	geometry: CampaignGeometry
}

export interface Stand {
	province: number
	// Whether the army is aboard ship off the province.
	aboard: boolean
}

export interface RestParams {
	engagement: Engagement
	side: WarSide
	capital: number
	geometry: CampaignGeometry
}

export interface Convoying {
	// Province the army is bound for, the land cell it boards from and the water
	// cells it sails between.
	site: number
	quay: number
	embark: number
	landing: number
	boardMs: number
	landMs: number
}

export interface ScheduleParams {
	stand: Stand
	next: Engagement
	side: WarSide
	free: number
	techLevel: number
	geometry: CampaignGeometry
}

export interface Schedule {
	march: March
	departMs: number
	arriveMs: number
	// The sea leg its own fleet carries it over; null for a march by land.
	convoying: Convoying | null
}

export interface AboardParams {
	army: ArmyFrame
	fleet: FleetFrame | null
	convoying: Convoying | null
	geometry: CampaignGeometry
}

export interface SideArmies {
	armies: ArmyFrame[]
	convoying: Convoying | null
}

export interface LeadParams {
	war: WarRecord
	side: WarSide
}

export interface SiegeEngagementParams {
	siege: SiegeRecord
	attacker: number
	timeMs: number
}

export interface EngagementsParams {
	war: WarRecord
	attacker: number
	timeMs: number
}
