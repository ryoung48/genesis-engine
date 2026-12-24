import type { GenesisProvinces } from "@/model/society/types"

export interface ForagerLandParams {
	provinces: GenesisProvinces
	agrarian: Float32Array | null
	leaderLevel: number
}

export interface RealmLandParams {
	nation: number
	provinces: number[]
}

export interface RealmLand {
	foragerKm2: number
	agrarianKm2: number
}

export interface LandChangeParams extends RealmLandParams {
	sign: 1 | -1
}

export interface ForagerLand {
	claim: (params: RealmLandParams) => void
	release: (params: RealmLandParams) => void
	fitsWith: (params: RealmLandParams) => boolean
	fitsWithout: (params: RealmLandParams) => boolean
}
