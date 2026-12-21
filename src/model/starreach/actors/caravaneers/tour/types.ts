import type { CaravanFleet, CaravanIndex, StateRef } from "@/model/starreach/actors/caravaneers/types"
import type { Fleet } from "@/model/starreach/fleets/types"

export type TourRef = StateRef & { caravan: CaravanFleet }

export type HomeRef = StateRef & { home: number }

export type LaunchParams = { index: CaravanIndex; launchDay: number }

export type ReachParams = TourRef & { fleet: Fleet; target: number }
