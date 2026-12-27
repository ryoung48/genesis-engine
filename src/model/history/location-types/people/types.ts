import type { LocationGround } from "@/model/history/location-types/ground/types"
import type { LocationWorld } from "@/model/history/location-types/types"
import type { WorldFrame } from "@/model/history/world-frame/types"

export interface ProvinceLocationsParams {
	world: LocationWorld
	province: number
}

export interface SplitPeopleParams extends ProvinceLocationsParams {
	ground: LocationGround
	frame: WorldFrame
}
