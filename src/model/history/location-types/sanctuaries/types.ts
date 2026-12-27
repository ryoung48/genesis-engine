import type {
	LocationForm,
	LocationReason,
	LocationTypesContext,
} from "@/model/history/location-types/types"

export interface SacredProvince {
	reason: Extract<LocationReason, "holy_seat" | "holy_site">
	religion: number
}

export interface SanctuaryFormParams {
	context: LocationTypesContext
	province: number
	religion: number
	reason: LocationReason
}

export type SanctuaryForm = Extract<
	LocationForm,
	"temple" | "monastery" | "shrine"
>

export interface DevotionParams {
	context: LocationTypesContext
	province: number
}

export interface Devotion {
	reason: Extract<LocationReason, "devout_culture" | "theocracy" | "faith">
	subject: number
	rate: number
}

export interface PlaceSanctuariesParams {
	context: LocationTypesContext
}
