import type { SharedRng } from "@/model/shared/random/rng"
import type { StateRef } from "@/model/starreach/unplugged/types"

export type SystemRef = StateRef & {
	system: number
}

export type BodyRef = StateRef & {
	body: number
}

export type RngRef = StateRef & {
	rng: SharedRng
}

export type RegisterParams = SystemRef & {
	unique: boolean
	core: boolean
}

export type PlaceParams = RngRef & {
	initializer: string
	ring: number
}

export type RollParams = {
	rng: SharedRng
	rolls: [number, number][]
}

export type OriginParams = RngRef & {
	system: number
}

export type FleetMixParams = SystemRef & {
	level: number
}

export type SurveyParams = BodyRef & {
	empire: number
}

export type FindParams = RngRef & {
	local: "maker" | "taken" | "creators" | "unplugged"
}
