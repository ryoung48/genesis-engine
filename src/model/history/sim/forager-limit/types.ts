import type { GenesisProvinces } from "@/model/society/types"

export interface ForagerLimitParams {
	agrarianKm2: number
	leaderLevel: number
}

export interface AllowsForagerLandParams extends ForagerLimitParams {
	// The realm's forager land once the claim is made.
	foragerKm2: number
}

export interface ProvinceAreasParams {
	provinces: Pick<GenesisProvinces, "count" | "areaKm2">
}
