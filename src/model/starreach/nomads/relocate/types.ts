import type { Fleet } from "@/model/starreach/fleets/types"
import type { Arkship } from "@/model/starreach/nomads/types"
import type { GameState } from "@/model/starreach/state/types"

export type FleetMoveParams = { fleet: Fleet; system: number }

export type RelocateParams = { state: GameState; arkship: Arkship; system: number }
