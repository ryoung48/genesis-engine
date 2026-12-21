import type { SharedRng } from "@/model/shared/random/rng"
import type { Species } from "@/model/starreach/species/types"
import type { Government } from "@/model/starreach/government/types"
import type { GameState } from "@/model/starreach/state/types"
import type { OriginStartOp } from "@/model/starreach/tables/types"

export type OpKind = OriginStartOp["kind"]

export type OpOf<K extends OpKind> = Extract<OriginStartOp, { kind: K }>

export type FounderParams = {
	rng: SharedRng
	species: Species
	government: Government
	origin: string
}

export type FounderResult = { homeTemplate: string; fits: boolean }

export type ActiveParams<K extends OpKind> = {
	state: GameState
	empire: number
	kind: K
}

export type EmpireStartParams = {
	state: GameState
	empire: number
}

export type SecondaryParams = {
	state: GameState
	empire: number
	colony: number
	op: OpOf<"secondary-species">
}

export type CountRef = {
	state: GameState
	count: number
}
