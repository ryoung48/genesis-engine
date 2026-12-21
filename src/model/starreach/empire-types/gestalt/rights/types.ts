import type { SpeciesRights } from "@/model/starreach/pops/types"
import type { GameState } from "@/model/starreach/state/types"
import type { CivicRule } from "@/model/starreach/empire-types/gestalt/types"

export type SubjectParams = {
	state: GameState
	rights: SpeciesRights
}

export type ApplyParams = SubjectParams & {
	rule: CivicRule
}
