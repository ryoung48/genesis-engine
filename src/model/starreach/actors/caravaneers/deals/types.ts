import type { CaravanIndex, CaravanOffer, EmpireRef, StateRef } from "@/model/starreach/actors/caravaneers/types"
import type { CaravanAtom, CaravanRule } from "@/model/starreach/tables/types"

export type RollParams = EmpireRef & { fleet: CaravanIndex }

export type OfferRef = StateRef & { offer: CaravanOffer }

export type WeightParams = EmpireRef & { base: number; rules: readonly CaravanRule[] }

export type AtomsParams = EmpireRef & { atoms: readonly CaravanAtom[] }

export type TimedParams = EmpireRef & { modifier: string; days: number }

export type FlagParams = EmpireRef & { flag: string }

export type Parts = { cost: readonly CaravanAtom[]; product: readonly CaravanAtom[] }
