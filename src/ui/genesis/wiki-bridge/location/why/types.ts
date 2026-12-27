import type { LocationReason } from "@/model/history/location-types/types"

export interface LocationWhyNames {
	nation: (id: number) => string
	religion: (id: number) => string
	culture: (id: number) => string
	river: (id: number) => string
}

export interface LocationWhyParams {
	reason: LocationReason
	subject: number
	// Nation, culture and good of the place itself, -1 or "" where it has none.
	nation: number
	culture: number
	good: string
	smallTown: boolean
	// Religion with a holy site here that the reason does not already name, or -1.
	sacredTo: number
	names: LocationWhyNames
}
