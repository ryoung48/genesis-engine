import type { GalaxyColonies } from "@/model/celestial/galaxy/colonies/types"
import type { TechScale } from "@/model/celestial/galaxy/nations/types"
import type { PackedGalaxyStars } from "@/model/celestial/galaxy/systems/types"
import type { OrbitBody } from "@/model/celestial/orbit-body/types"

export type PopulatedWorld = Pick<
	OrbitBody,
	"diameterKm" | "landCoverage" | "habitability"
>

export interface WorldPopulationParams {
	world: PopulatedWorld
	techLevel: number
}

export interface HomeworldPopulationsParams {
	galaxySeed: number
	packed: PackedGalaxyStars
	capitals: Int32Array
	colonies: GalaxyColonies
	techScale: TechScale
}
