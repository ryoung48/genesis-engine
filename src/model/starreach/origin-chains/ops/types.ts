import type { SharedRng } from "@/model/shared/random/rng"
import type { ChainHolding, EmpireRef } from "@/model/starreach/origin-chains/types"

export type HoldingParams = EmpireRef & { holding: ChainHolding }

export type TraitParams = HoldingParams & { trait: string; add: boolean }

export type OfferParams = HoldingParams & { rng: SharedRng; leaderClass: string; level: number; traits: string[] }

export type SupportParams = EmpireRef & { mult: number; resource: string }

export type TargetParams = HoldingParams & { rng: SharedRng }
