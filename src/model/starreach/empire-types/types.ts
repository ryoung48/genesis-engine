import type { SharedRng } from "@/model/shared/random/rng"
import type { Government } from "@/model/starreach/government/types"
import type { Species } from "@/model/starreach/species/types"
import type { GameState } from "@/model/starreach/state/types"
import type { AuthorityKind, Predicate } from "@/model/starreach/tables/types"

export type EmpireType = {
	kind: AuthorityKind
	origin: string
}

export type EmpireContextParams = {
	species: Species
	government: Government
	origin: string
}

export type EmpireHoldsParams = {
	state: GameState
	empire: number
	predicate: Predicate
}

export type EmpireTypeRollParams = {
	rng: SharedRng
	species: Species
	government: Government
	taken: readonly string[]
	rejected: readonly string[]
}

export type EmpireTypeValidateParams = {
	empireType: EmpireType
	species: Species
	government: Government
}

export type EmpireTypeValidation = { valid: boolean; reasons: string[] }

export type GestaltParams = { empireType: EmpireType }

export type KindParams = { authority: string }

export type EmpireTypeModifiersParams = { empireType: EmpireType }
