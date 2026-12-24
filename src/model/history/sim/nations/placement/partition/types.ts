import type { DejureTitles } from "@/model/society/dejure/types"
import type { GenesisProvinces } from "@/model/society/types"

export interface PartitionRealmsParams {
	provinces: GenesisProvinces
	titles: DejureTitles
	assignment: Int32Array
	seeds: number[]
	sizes: number[]
	budgets: number[]
	buckets: [number, number][]
	// [JUSTIFICATION] Existing callers may use province-count targets.
	areaWeighted?: boolean
	// [JUSTIFICATION] Count-based placement without an area projection has no count target.
	maxNations?: number
	habitability: Float32Array
	coastal: Uint8Array
	// [JUSTIFICATION] null where any province may hold a capital (Earth imports).
	agrarian: Float32Array | null
	leaderLevel: number
}

export interface PartitionPiece {
	owner: number
	members: number[]
	gain: number
}
