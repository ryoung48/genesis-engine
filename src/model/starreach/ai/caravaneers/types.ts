import type { CaravanOffer } from "@/model/starreach/actors/caravaneers/types"
import type { GameState } from "@/model/starreach/state/types"

export type EmpireParams = { state: GameState; empire: number }

export type OfferParams = EmpireParams & { offer: CaravanOffer }

export type CasinoChoice = "slots" | "lootbox" | "coinz" | "exit"
