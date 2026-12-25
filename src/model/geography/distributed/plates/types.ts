import type { ArcPiece } from "@/model/geography/distributed/isles/types"
import type { PlateNet } from "@/model/geography/distributed/net/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface BuildPlatesParams {
	mesh: SphereMesh
	net: PlateNet
	pieces: ArcPiece[]
	inlandKm: Float32Array
}

export interface WholePlatesParams {
	mesh: SphereMesh
	plateOf: Int32Array
}
