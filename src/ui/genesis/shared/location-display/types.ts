import type { LocationGround } from "@/model/history/location-types/ground/types"
import type {
	LocationForm,
	LocationTypes,
	LocationWorld,
	StrongholdForm,
} from "@/model/history/location-types/types"
import type { WorldFrame } from "@/model/history/world-frame/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

export type LocationIconKind =
	| "town"
	| "capital"
	| StrongholdForm
	| "tribal_camp"
	| "tribal_stronghold"
	| "temple"
	| "monastery"
	| "shrine"
	| "small_town"
	| "village"
	| "hamlet"
	| "wild"

export interface LocationIcon {
	kind: LocationIconKind
	walled: boolean
	sacred: boolean
	// How the people of the place build.
	style: SettlementStyle
	// Size against the plain town.
	scale: number
}

// The spacing on screen that has to be wide enough before a site is drawn.
export type LocationReach = "world" | "province" | "location"

export interface LocationSite {
	location: number
	province: number
	region: number
	icon: LocationIcon
	reach: LocationReach
	// Stands where the province's name is written.
	named: boolean
}

export interface LocationSiteSet {
	r_xyz: Float32Array
	elevation: Float32Array
	// Mean distance between neighbours, in radians.
	spacing: Record<Exclude<LocationReach, "world">, number>
	// Most important first: where two would overlap, the earlier one stays.
	sites: LocationSite[]
}

export interface LocationDisplayParams {
	world: SerializedGenesisWorld
	frame: WorldFrame
}

export interface LocationBase {
	world: LocationWorld
	ground: LocationGround
	// Building style of each province at a frame.
	stylesAt: (frame: WorldFrame) => (province: number) => SettlementStyle
	// Height of the drawn terrain, which the markers stand on.
	elevation: Float32Array
}

export interface LocationDisplay extends LocationBase {
	frame: WorldFrame
	types: LocationTypes
}

export interface MeanSpacingParams {
	world: LocationWorld
	count: number
}

export interface RankedSite extends LocationSite {
	rank: number
	people: number
}

export interface FormStyle {
	kind: LocationIconKind
	scale: number
	reach: LocationReach
	rank: number
}

export type FormStyles = Partial<Record<LocationForm, FormStyle>>
