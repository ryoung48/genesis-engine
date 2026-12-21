import type { Federation } from "@/model/starreach/diplomacy/federations/types"
import type { GameState } from "@/model/starreach/state/types"
import type { FederationLawEffect } from "@/model/starreach/tables/types"

export type LawContext = {
	state: GameState
	federation: Federation
}

export type EnactRef = LawContext & {
	law: string
}

export type EffectRef = LawContext & {
	effect: FederationLawEffect
}

export type EffectsRef = LawContext & {
	effects: FederationLawEffect[]
}

export type AvailableRef = LawContext & {
	law: string
	proposer: number
}

export type CategoryRef = LawContext & {
	category: string
}

export type WeighRef = LawContext & {
	law: string
	viewer: number
	proposer: number
}

export type LawRejection = "unknown-law" | "law-held" | "law-not-available" | "law-blocked"
