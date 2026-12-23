import type { SphereMesh } from "@/model/mesh/types"

export interface SeepageDrainsParams {
	mesh: Pick<SphereMesh, "adjOffset" | "adjList" | "r_xyz">
	planetRadiusKm: number
	elevationKm: Float32Array
	isLand: Uint8Array
	basinId: Int32Array
	basin: number
	from: number
}

export interface SeepageDrain {
	headM: number
	distanceM: number
}

export interface SeepageRateParams {
	drains: SeepageDrain[]
	surfaceM: number
}

export interface TerminalSalinityParams {
	inflowM3s: number
	seepageM3s: number
}
