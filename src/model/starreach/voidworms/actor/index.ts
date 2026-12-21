import type { ActorQuery } from "@/model/starreach/voidworms/actor/types"

function is({ state, empire }: ActorQuery): boolean {
	return empire >= 0 && state.voidworms.empire === empire
}

function crisis({ state, empire }: ActorQuery): boolean {
	return is({ state, empire }) && state.voidworms.phase === "crisis"
}

function immune({ state, empire }: ActorQuery): boolean {
	return state.voidworms.immune.includes(empire)
}

export const VOIDWORM_ACTOR = { is, crisis, immune }
