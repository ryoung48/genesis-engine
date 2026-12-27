import type { LocationTypes } from "@/model/history/location-types/types"

export interface ReadLocationParams {
	types: LocationTypes
	location: number
}
