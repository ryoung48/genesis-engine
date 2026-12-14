import type { ReligionPlacement } from "@/model/history/sim/religion/placement/types"
import type { WayOfLifeArrays } from "@/model/society/farming/types"
import type { ProvincePopulation } from "@/model/society/population/types"
import type {
	GenesisNationHierarchy,
	GenesisProvinces,
} from "@/model/society/types"

export interface HolySites {
	sites: Int32Array
	eminent: Uint8Array
	wild: Uint8Array
	religiousSeat: Int32Array
	headRealm: Int32Array
	headKind: Uint8Array
	landed: Uint8Array
	forager: Uint8Array
}

export interface PlaceHolySitesParams {
	placement: ReligionPlacement
	provinces: GenesisProvinces
	population: ProvincePopulation
	urbanPopulation: Float32Array
	wayOfLife: WayOfLifeArrays
	nations: GenesisNationHierarchy
	elevationKm: Float32Array
	r_xyz: Float32Array
	planetRadiusKm: number
	theocracyCapitals: ReadonlySet<number>
	seed: number
}

export interface SiteContext {
	params: PlaceHolySitesParams
	inhabited: Uint8Array
	foraging: Uint8Array
	meanElevation: Float32Array
	cradles: Set<number>
	members: number[][]
}

export interface MeanElevationParams {
	provinces: GenesisProvinces
	elevationKm: Float32Array
}

export interface InhabitedMembersParams {
	context: SiteContext
	religion: number
	forager: boolean
}

export type RankSitesParams = InhabitedMembersParams

export interface RankedSites {
	ranked: number[]
	sanctity: Map<number, number>
}

export interface SpacedSitesParams {
	context: SiteContext
	ranked: number[]
	core: number[]
	spacingFactor: number
}

export interface SpacedSites {
	spaced: number[]
	rest: number[]
}

export interface WildSiteParams {
	context: SiteContext
	religion: number
	sites: number[]
}

export interface FoundersParams {
	placement: ReligionPlacement
	context: SiteContext
}

export interface HeadSeat {
	seat: number
	realm: number
	kind: number
}

export interface SeatParams {
	context: SiteContext
	religion: number
	sites: number[]
	sanctity: Map<number, number>
	theocracyCapitals: ReadonlySet<number>
	head: string
}

export interface HeadRealmParams {
	context: SiteContext
	religion: number
}

export interface SeatOrderParams {
	holySites: HolySites
	placement: ReligionPlacement
}

export interface LandedParams {
	holySites: HolySites
	nations: Pick<GenesisNationHierarchy, "seeds" | "assignment"> & {
		governmentType: Uint8Array
	}
}
