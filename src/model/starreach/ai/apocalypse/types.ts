import type { Fleet } from "@/model/starreach/fleets/types"
import type { ShipKind } from "@/model/starreach/fleets/ships/types"
import type { GameState } from "@/model/starreach/state/types"
import type { PlanetKillerRow } from "@/model/starreach/tables/types"

export type EmpireParams = { state: GameState; empire: number }

export type KindParams = EmpireParams & { kind: ShipKind }

export type FleetParams = EmpireParams & { fleet: Fleet }

export type StrikeParams = FleetParams & { rows: PlanetKillerRow[] }

export type Strike = { row: PlanetKillerRow; body: number }
