import type {
	FarmingResult,
	WayOfLifeField,
} from "@/model/society/farming/types"
import type {
	CradleChoice,
	MigrationResult,
} from "@/model/society/migration/types"
import type { GenesisProvinces } from "@/model/society/types"

export interface SettlementSource {
	provinces: GenesisProvinces
	migration: MigrationResult
	farming: FarmingResult
	cradles: CradleChoice[]
	siteScore: Float32Array
	r_xyz: Float32Array
	planetRadiusKm: number
	horizonYear: number
}

export interface SettlementAtParams {
	source: SettlementSource
	startYear: number
	leaderLevel: number
}

export interface SettlementAt {
	wave: number
	settledMask: Uint8Array
	settledAtStart: Uint8Array
	settledCount: number
	agrarianShare: Float32Array
	wayOfLife: WayOfLifeField
	stateLand: Uint8Array
	stateLandCount: number
}

export interface HeldAtParams extends SettlementAtParams {
	settlement: SettlementAt
	required: Uint8Array
}
