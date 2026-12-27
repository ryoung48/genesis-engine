import type { GenesisRivers } from "@/model/geography/terrain/rivers/types"
import type { SphereMesh } from "@/model/mesh/types"

export interface DrawFloodplainRiversParams {
	mesh: Pick<SphereMesh, "numRegions" | "r_xyz">
	elevation: Float32Array
	riverLand: Uint8Array
	wetlandKind: Uint8Array
	rainfallAnnual: Float32Array
	petMonthly: Float32Array
	rivers: Pick<
		GenesisRivers,
		| "lines"
		| "flow"
		| "flow_monthly"
		| "drainTarget"
		| "drawn"
		| "regime"
		| "floodFrom"
		| "floodTo"
		| "farFed"
	>
}
