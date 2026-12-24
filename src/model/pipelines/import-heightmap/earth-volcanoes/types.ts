import type { SphereMesh } from "@/model/mesh/types"

export type KnownVolcano = readonly [
	name: string,
	lonDeg: number,
	latDeg: number,
]

export interface VolcanoRegionsParams {
	mesh: SphereMesh
	isLand: Uint8Array
}
