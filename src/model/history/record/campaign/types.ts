import type { SiegeRecord, WarRecord } from "@/model/history/record/types"
import type { WorldFrame } from "@/model/history/world-frame/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export type ArmyState = "resting" | "marching" | "fighting" | "besieging"

export type WarSide = "attacker" | "defender"

export type ArmyRole = "attacking" | "defending" | "none"

export interface CampaignGeometry {
	xyz: Float32Array
	adjOffset: Int32Array
	adjList: Int32Array
	planetRadiusKm: number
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
	// Whether its realm fights the crown in a rebellion or throne war.
	rebel: boolean
	// Realms with mobilized troops fighting beside it, largest first; counted in its soldiers.
	allies: ArmyAlly[]
}

export interface ArmiesAtParams {
	wars: WarRecord[]
	frame: WorldFrame
	timeMs: number
	geometry: CampaignGeometry
}

export interface HomeParams {
	frame: WorldFrame
	nation: number
}

export interface Engagement {
	kind: "battle" | "siege"
	timeMs: number
	endTimeMs: number
	site: number
	// The side that attacked or besieged.
	initiative: WarSide
	// Null while a siege is still running.
	winner: WarSide | null
	soldiers: Record<WarSide, number>
	losses: Record<WarSide, number>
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

export interface RestParams {
	engagement: Engagement
	side: WarSide
	capital: number
	geometry: CampaignGeometry
}

export interface BackParams {
	site: number
	capital: number
	geometry: CampaignGeometry
	// Whether to step off the site even when no neighbour lies nearer the capital.
	leave: boolean
}

export interface ProvinceVecParams {
	geometry: CampaignGeometry
	province: number
}

export interface SlerpParams {
	from: Vec3
	to: Vec3
	fraction: number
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
