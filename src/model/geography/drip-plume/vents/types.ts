import type { Corona } from "@/model/geography/drip-plume/coronae/types"
import type { Dome } from "@/model/geography/drip-plume/uplands/types"
import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"
import type { PlumeRecord } from "@/model/geography/terrain/plumes/types"
import type { VolcanoSite } from "@/model/geography/terrain/volcano-edifices/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"

export interface DripVentsParams {
	space: SimSpace
	crust: CrustRaster
	seed: number
	domes: Dome[]
	coronae: Corona[]
}

export interface DripVents {
	plumes: PlumeRecord
	sites: VolcanoSite[]
}

export interface MoveParams {
	from: Vec3
	bearing: number
	km: number
}

export interface AddVentParams {
	at: Vec3
	small: boolean
}
