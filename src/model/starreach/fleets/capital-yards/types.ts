import type { GameState } from "@/model/starreach/state/types"
import type { ShipKind } from "@/model/starreach/fleets/ships/types"

export type YardsRef = { state: GameState; empire: number }

export type YardsKindRef = YardsRef & { kind: ShipKind }

export type KindRef = { kind: ShipKind }
