import type { BorderRivals } from "@/model/history/location-types/rivalry/types"
import type { RoadLandmarks } from "@/model/history/location-types/roads/types"
import type {
	LocationReason,
	LocationTypesContext,
} from "@/model/history/location-types/types"

export interface PlaceStrongholdsParams {
	context: LocationTypesContext
}

export interface StrongholdContext extends LocationTypesContext {
	landmarks: RoadLandmarks
	rivals: BorderRivals
	districts: ReadonlySet<number>
	fortLevel: number
	// Province TL that pulls down town walls.
	openLevel: number
	// Lords hold the countryside from castles.
	lordly: boolean
	// 0 to 2 by nation: how its people compare with the mean nation's.
	powers: ReadonlyMap<number, number>
}

export interface Claim {
	location: number
	reason: LocationReason
	subject: number
	site: number
	strength: number
	// Stands whatever its neighbours hold.
	kept: boolean
}

export interface ProvinceClaimParams {
	context: StrongholdContext
	province: number
}

export interface LocationClaimParams extends ProvinceClaimParams {
	location: number
}

export interface OutclaimedParams {
	context: StrongholdContext
	claims: (Claim | null)[]
	province: number
}

export interface StrongholdLevelParams extends ProvinceClaimParams {
	claim: Claim
}

export interface ChangedLevelParams {
	leadingLevel: number
	// Province TL that has changed at each leading TL.
	change: { domain: number[]; range: number[] }
}
