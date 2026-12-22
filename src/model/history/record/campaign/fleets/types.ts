import type { March } from "@/model/history/record/campaign/march/types"
import type {
	ArmyFrame,
	ArmyRole,
	CampaignGeometry,
	Convoying,
	WarSide,
} from "@/model/history/record/campaign/types"
import type { WarRecord } from "@/model/history/record/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export type FleetState = "anchored" | "sailing" | "fighting" | "blockading"

export interface FleetFrame {
	warId: number
	nation: number
	side: WarSide
	state: FleetState
	role: ArmyRole
	position: Vec3
	ships: number
	// Ships lost in the battle on display; 0 otherwise.
	losses: number
	// Province it fights or blockades off; -1 when there is none.
	site: number
	rebel: boolean
}

export interface FleetTask {
	// An escort carries its side's army over the sea.
	kind: "battle" | "blockade" | "escort"
	timeMs: number
	endTimeMs: number
	// Province whose harbour it happens off.
	port: number
	initiative: WarSide
	winner: WarSide
	// Ships each side has left; null where the record counts none.
	ships: Record<WarSide, number | null>
	losses: Record<WarSide, number>
	// Whether the side with the initiative brought its army along.
	convoy: boolean
}

export interface TasksParams {
	war: WarRecord
	attacker: number
}

export interface FleetsAtParams extends TasksParams {
	side: WarSide
	nation: number
	rebel: boolean
	convoying: Convoying | null
	// The side's main army; null when it has none on the map.
	army: ArmyFrame | null
	techLevel: number
	timeMs: number
	geometry: CampaignGeometry
}

export interface LegParams {
	march: March
	arriveMs: number
	free: number
	timeMs: number
	geometry: CampaignGeometry
}

export interface Leg {
	position: Vec3
	moving: boolean
}
