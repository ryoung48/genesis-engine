import type { GenesisLandmarks } from "@/model/geography/terrain/landmarks/types"
import type { SIM_DERIVE } from "@/model/history/sim/derive"
import type { SphereMesh } from "@/model/mesh/types"
import type { POST_ELEVATION } from "@/model/pipelines/post-elevation"
import type { GenesisParams } from "@/model/pipelines/types"
import type { StageTiming } from "@/model/shared/timing/types"
import type { GenesisNationHierarchy } from "@/model/society/types"

export interface DeriveProvinceSocietyInput {
	isEarthImport: boolean
	mesh: SphereMesh
	params: Pick<GenesisParams, "seed" | "planetRadiusKm" | "targetTechLevel">
	post: Pick<
		ReturnType<typeof POST_ELEVATION.runPostElevationPipeline>,
		| "coastal"
		| "settledMask"
		| "agrarianShare"
		| "landmarks"
		| "population"
		| "provinces"
		| "rivers"
		| "topography"
		| "waterAccess"
	>
	isLand: Uint8Array
	statehood: {
		nations: GenesisNationHierarchy | undefined
		mask: Uint8Array | undefined
	}
}

type DerivedSociety = ReturnType<typeof SIM_DERIVE.deriveSociety>

export interface DerivedProvinceSociety {
	nations: DerivedSociety["nations"]
	cultures: DerivedSociety["cultures"]
	heritages: DerivedSociety["heritages"]
	religions: DerivedSociety["religions"]
	religionFamilies: DerivedSociety["religionFamilies"]
	religionTypes: DerivedSociety["religionTypes"]
	religionGender: DerivedSociety["religionGender"]
	landmarks: GenesisLandmarks
	settlementRegions: Int32Array
	settlementWaterLandmarks: Int32Array
	settlementPortRegions: Int32Array
	timings: StageTiming[]
}
