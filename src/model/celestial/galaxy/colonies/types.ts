import type {
	LaneNetwork,
	TechScale,
} from "@/model/celestial/galaxy/nations/types"
import type { PackedGalaxyStars } from "@/model/celestial/galaxy/systems/types"

export interface PlaceColoniesParams extends LaneNetwork {
	galaxySeed: number
	packed: PackedGalaxyStars
	ownership: Int32Array
	capitals: Int32Array
	techScale: TechScale
}

export interface MeasureCapitalLanesParams extends LaneNetwork {
	ownership: Int32Array
	capitals: Int32Array
}

export interface SurveySystemParams {
	galaxySeed: number
	packed: PackedGalaxyStars
	systemIndex: number
	isCapital: boolean
}

export interface SystemSurvey {
	starIndex: number
	bodyIndex: number
	moonIndex: number
	habitability: number
	hasRichBelt: boolean
}

export interface GalaxyColonies {
	/** Colony n is nation n's homeworld for every n below the nation count. */
	system: Int32Array
	nation: Int32Array
	starIndex: Uint8Array
	/** Positions in the generated star's bodies and that body's moons. */
	bodyIndex: Int32Array
	/** -1 when the colony is on a planet rather than a moon. */
	moonIndex: Int32Array
	habitability: Uint8Array
	lanesFromCapital: Uint16Array
}
