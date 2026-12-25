import type { WorldFrame } from "@/model/history/world-frame/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export type DiseaseRgb = [number, number, number]

export interface DiseaseProvinceParams {
	frame: WorldFrame
	province: number
}

export interface DiseaseTint {
	color: DiseaseRgb
	/** How far the tint covers the map below it, 0 to 1. */
	weight: number
}

export interface EpidemicNameParams {
	frame: WorldFrame
	epidemicId: number
}

export interface DiseaseHover {
	label: string
	value: string
	color: DiseaseRgb | null
}

export interface DiseaseOverlayParams {
	frame: WorldFrame
	world: SerializedGenesisWorld
}

export interface DiseaseOverlay {
	world: SerializedGenesisWorld
	/** Tint weight, then red, green and blue, for each region. */
	regionTint: Float32Array
	/** Strength of the active outbreak, 0 to 1. */
	regionSeverity: Float32Array
	/** Epidemic id, or -1 where no outbreak is active. */
	regionEpidemic: Int32Array
	names: ReadonlyMap<number, string>
}
