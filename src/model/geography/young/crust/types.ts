import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"
import type { WorldSample } from "@/model/geography/tectonics/world-sample/types"
import type { Basin, Impact } from "@/model/geography/young/impacts/types"
import type { RiftBelt } from "@/model/geography/young/rift-belt/types"

export interface BuildYoungCrustParams {
	space: SimSpace
	sample: WorldSample
	inlandKm: Float32Array
	belt: RiftBelt
	basins: Basin[]
	craters: Impact[]
}

export interface CalmPlumesParams {
	crust: CrustRaster
}

export interface RecordYoungCrustParams {
	crust: CrustRaster
	land: Uint8Array
}
