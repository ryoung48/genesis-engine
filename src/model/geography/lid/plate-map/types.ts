import type { TectonicPlate } from "@/model/geography/tectonics/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface FinishPlatesParams {
	mesh: SphereMesh
	plateOf: Int32Array
	inlandKm: Float32Array
	oceanBelow: number
	edgeReachKm: number
}

export interface PlateMap {
	plates: TectonicPlate[]
	plateOf: Int32Array
	edgeKm: Float64Array
}
