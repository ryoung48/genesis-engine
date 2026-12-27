import type { LocationGround } from "@/model/history/location-types/ground/types"
import type { WorldFrame } from "@/model/history/world-frame/types"
import type { WayOfLifeArrays } from "@/model/society/farming/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export type LocationType =
	| "wasteland"
	| "wild"
	| "town"
	| "temple"
	| "castle"
	| "tribal"
	| "village"

export type StrongholdForm =
	| "keep"
	| "castle"
	| "citadel"
	| "outpost"
	| "fort"
	| "fortress"

export type LocationForm =
	| "wasteland"
	| "wild"
	| "town"
	| "city"
	| "metropolis"
	| "temple"
	| "monastery"
	| "shrine"
	| StrongholdForm
	| "tribal_camp"
	| "tribal_stronghold"
	| "small_town"
	| "village"
	| "hamlet"

export interface LocationFormEntry {
	form: LocationForm
	type: LocationType
	label: string
}

export type LocationReason =
	| "desolate"
	| "unsettled"
	| "foragers"
	| "poor_land"
	| "emptied"
	| "capital"
	| "metropolis"
	| "market"
	| "largest_town"
	| "holy_seat"
	| "holy_site"
	| "devout_culture"
	| "theocracy"
	| "faith"
	| "war"
	| "pass"
	| "crossing"
	| "border"
	| "district"
	| "old_town"
	| "lordship"
	| "castle_culture"
	| "tribe"
	| "stateless"
	| "livelihood"

export type LocationWorld = Pick<
	SerializedGenesisWorld,
	| "mesh"
	| "elevation_km"
	| "climateZones"
	| "vegetation"
	| "topography"
	| "coastal"
	| "rivers"
> & {
	[Key in
		| "provinces"
		| "locations"
		| "settlementRegions"
		| "holySites"
		| "religionTypes"
		| "religionFamilies"
		| "cultureTraditions"]-?: NonNullable<SerializedGenesisWorld[Key]>
} & { seed: number }

export interface AssignLocationTypesParams {
	world: LocationWorld
	ground: LocationGround
	frame: WorldFrame
	wayOfLife: WayOfLifeArrays
	leaderLevel: number
}

export interface LocationTypes {
	form: Uint8Array
	reason: Uint8Array
	// What the reason speaks of: a nation, religion, culture, river or province index, or -1.
	subject: Int32Array
	site: Int32Array
	walled: Uint8Array
	// Religion with a holy site or its seat here, or -1.
	sacredTo: Int32Array
}

export interface PlaceLocationParams {
	types: LocationTypes
	location: number
	form: LocationForm
	reason: LocationReason
	subject: number
	site: number
}

export interface IsTownParams {
	frame: WorldFrame
	provinces: LocationWorld["provinces"]
	seats: Uint8Array
	province: number
}

export interface ProvinceSeatsParams {
	frame: WorldFrame
	settlementRegions: Int32Array
	leaderLevel: number
}

export interface LocationTypesContext extends AssignLocationTypesParams {
	types: LocationTypes
	// Highest province TL of the frame, which dates it.
	leadingLevel: number
	members: number[][]
	// Province holds enough townspeople, or a road's end, for a place of its own.
	seats: Uint8Array
	// Location of each province's town or road end, whether or not anyone lives there.
	seatLocation: Int32Array
	// Provinces whose people farm or herd.
	settled: Uint8Array
	towns: Uint8Array
	capitals: Map<number, number>
}
