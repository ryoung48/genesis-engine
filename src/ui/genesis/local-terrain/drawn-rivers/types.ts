import type { LocalTerrainWorld } from "@/model/geography/terrain/local-terrain/types"
import type { GenesisRivers } from "@/model/geography/terrain/rivers/types"

export interface DrawnRiversWorld extends Omit<LocalTerrainWorld, "rivers"> {
	elevation: Float32Array
	rivers: LocalTerrainWorld["rivers"] &
		Pick<GenesisRivers, "lines" | "minFlow" | "maxFlow">
}
