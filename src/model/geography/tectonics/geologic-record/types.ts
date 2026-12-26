import type { CrustRaster } from "@/model/geography/tectonics/crust/types"
import type { OldFloodBasalts } from "@/model/geography/tectonics/geologic-record/old-lavas/types"
import type { SimSpace } from "@/model/geography/tectonics/sim-mesh/types"
import type { WorldSample } from "@/model/geography/tectonics/world-sample/types"
import type { StampedCrater } from "@/model/geography/terrain/craters/types"

export interface SedimentSettings {
	platformKm: number
	shelfKm: number
	riftKm: number
	forelandKm: number
	floodMyr: number
	wearKmPerMyr: number
	driftDeg: number
	oldDriftDeg: number
	marginShare: number
	accretedArcShare: number
	oldArcShare: number
	slabChangeShare: number
	oldLavaCount: readonly [number, number]
	limestoneShare: number
	limestonePatch: number
	islandKm2: number
}

export interface RecordGeologyParams {
	space: SimSpace
	sample: WorldSample
	crust: CrustRaster
	seed: number
	land: Uint8Array
	heightKm: Float32Array
	craters: StampedCrater[]
}

export interface BuildGeologicRecordParams
	extends Pick<RecordGeologyParams, "space" | "crust" | "seed" | "land"> {
	settings: SedimentSettings
	sinkKm: Float32Array
}

export interface GeologicRecord {
	oldLip: OldFloodBasalts
	shares: Record<string, number>
}
