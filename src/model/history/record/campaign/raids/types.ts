import type { March } from "@/model/history/record/campaign/march/types"
import type { CampaignGeometry } from "@/model/history/record/campaign/types"
import type { RaidRecord } from "@/model/history/record/types"
import type { WorldFrame } from "@/model/history/world-frame/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export type RaidState = "marching" | "sailing" | "fighting"

export interface RaidFrame {
	// Position of the raid in the record.
	raidId: number
	nation: number
	// The raiders, or the force sent to drive them off.
	role: "attacking" | "defending"
	state: RaidState
	position: Vec3
	soldiers: number
	// Losses in the clash on display; 0 otherwise.
	losses: number
	// Ships carrying the raiders at this moment; 0 ashore.
	ships: number
	// Province being raided; -1 on the way there and back.
	site: number
	success: boolean
}

export interface RaidsAtParams {
	raids: RaidRecord[]
	frame: WorldFrame
	timeMs: number
	geometry: CampaignGeometry
}

export interface MusterParams {
	raid: RaidRecord
	frame: WorldFrame
	geometry: CampaignGeometry
}

export interface OutingParams {
	raid: RaidRecord
	march: March
	timeMs: number
	geometry: CampaignGeometry
}

export type Outing = Pick<RaidFrame, "state" | "position" | "site">
