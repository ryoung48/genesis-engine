import type { Federation } from "@/model/starreach/diplomacy/federations/types"

export type LawRef = {
	id: string
}

export type CategoryRef = {
	federation: Federation
	category: string
}

export type HasLawRef = {
	federation: Federation
	law: string
}

export type FederationRef = {
	federation: Federation
}

export type RuleRef = {
	federation: Federation
	key: string
}

export type SettingRef = {
	federation: Federation
	name: string
}

export type FlagRef = {
	federation: Federation
	flag: string
	day: number
}

export type SuccessionPower = "diplomatic-weight" | "economy" | "tech" | "fleet"
