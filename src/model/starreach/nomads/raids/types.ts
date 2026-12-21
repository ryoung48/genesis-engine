import type { Arkship, Contract, Waystation } from "@/model/starreach/nomads/types"
import type { GameState } from "@/model/starreach/state/types"
import type { War, WarSide } from "@/model/starreach/war/types"

export type PairParams = { state: GameState; a: number; b: number }

export type EmpireParams = { state: GameState; empire: number }

export type BenefitParams = { state: GameState; empire: number; nomad: number }

export type OpenParams = { state: GameState; attacker: number; defender: number }

export type TrespassParams = { state: GameState; owner: number; nomad: number }

export type TermsParams = { state: GameState; war: War; winner: WarSide | null }

export type SeizeParams = { state: GameState; raider: number; defender: number }

export type ExpelParams = { state: GameState; owner: number; defender: number; takeStockpile: boolean }

export type SideParams = { state: GameState; war: War; side: WarSide }

export type ExpelSideParams = SideParams & { takeStockpile: boolean }

export type SeizeArkParams = { state: GameState; raider: number; arkship: Arkship }

export type FlagKeyParams = { state: GameState; key: string }

export type DropParams = { state: GameState; contract: Contract }

export type StockParams = { state: GameState; owner: number; station: Waystation }

export type SystemChoiceParams = { state: GameState; owner: number; defender: number }
export type SystemParams = { state: GameState; system: number }
export type PickSystemParams = { state: GameState; systems: number[]; neighbors: (system: number) => number[] }
