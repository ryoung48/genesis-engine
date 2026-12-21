import type { GameState } from "@/model/starreach/state/types"
import type { ArkshipKind } from "@/model/starreach/tables/types"

export type ExtraParams = { state: GameState; empire: number; kind: ArkshipKind }
