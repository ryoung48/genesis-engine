import type {
	LaneNetwork,
	TechScale,
} from "@/model/celestial/galaxy/nations/types"
import type { GalaxySurvey } from "@/model/celestial/galaxy/survey/types"

export interface PlaceColoniesParams extends LaneNetwork {
	survey: GalaxySurvey
	ownership: Int32Array
	capitals: Int32Array
	techScale: TechScale
}

export interface MeasureCapitalLanesParams extends LaneNetwork {
	ownership: Int32Array
	capitals: Int32Array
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
