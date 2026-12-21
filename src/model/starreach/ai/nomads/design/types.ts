import type { Arkship, Waystation } from "@/model/starreach/nomads/types"
import type { GameState } from "@/model/starreach/state/types"
import type { ArkshipDesignKind } from "@/model/starreach/tables/types"

export type DesignArkshipParams = { state: GameState; arkship: Arkship }

export type DesignStationParams = { state: GameState; station: Waystation }

export type ArkshipChoice = { id: string; kind: ArkshipDesignKind }

export type DepositCountParams = { state: GameState; system: number }

export type DepositCounts = { energy: number; mining: number; research: number }
