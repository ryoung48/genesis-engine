import type {
	Galaxy,
	GalaxyParams,
	GalaxyStageTiming,
} from "@/model/celestial/galaxy/types"
import type { PackedWorlds } from "@/model/celestial/galaxy/worlds/types"

export interface GalaxyWorkerGenerateRequest {
	type: "generate"
	params: GalaxyParams
}

export type GalaxyWorkerRequest = GalaxyWorkerGenerateRequest

export interface GalaxyWorkerProgressResponse {
	type: "progress"
	label: string
	pct: number
}

export interface GalaxyWorkerDoneResponse {
	type: "done"
	galaxy: Galaxy
	timings: GalaxyStageTiming[]
	// Null unless the request had params.pregenerateAllSystems set.
	worlds: PackedWorlds | null
}

export interface GalaxyWorkerErrorResponse {
	type: "error"
	message: string
	stack?: string
}

export type GalaxyWorkerResponse =
	| GalaxyWorkerProgressResponse
	| GalaxyWorkerDoneResponse
	| GalaxyWorkerErrorResponse
