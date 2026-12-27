import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"
import type { Basin } from "@/model/geography/young/impacts/types"
import type { RiftBelt } from "@/model/geography/young/rift-belt/types"

export interface YoungVentsParams {
	space: SimSpace
	seed: number
	belt: RiftBelt
	basins: Basin[]
}
