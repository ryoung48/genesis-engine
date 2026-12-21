import type { Arkship, Contract } from "@/model/starreach/nomads/types"
import type { GameState } from "@/model/starreach/state/types"

export type ContractRef = { state: GameState; contract: Contract }

export type CancelParams = ContractRef & { refund: boolean }

export type AcceptParams = { state: GameState; arkship: Arkship; contract: Contract }

export type CompleteParams = { state: GameState; arkship: Arkship; gained: Record<string, number> }

export type IssueParams = { state: GameState; issuer: number }

export type BonusParams = { state: GameState; empire: number }

export type ActiveParams = { state: GameState; arkship: Arkship }

export type OpenParams = { state: GameState; arkship: Arkship }

export type SystemResourceParams = { state: GameState; system: number }

export type CapableParams = { state: GameState; arkship: Arkship }

export type OptionWeight = { kind: string; weight: number }

export type RewardParams = { state: GameState; contract: Contract; trade: number; resource: string; amount: number }
