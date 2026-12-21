import type { Bypass } from "@/model/starreach/actors/types"
import type { LinkParams } from "@/model/starreach/actors/lanes/types"

function kindOf({ state, a, b }: LinkParams): Bypass["kind"] | undefined {
	return state.actors.bypasses.find((entry) => entry.active && ((entry.a === a && entry.b === b) || (entry.a === b && entry.b === a)))?.kind
}

function isBypass({ state, a, b }: LinkParams): boolean {
	return kindOf({ state, a, b }) !== undefined
}

export const ACTOR_LANES = { kindOf, isBypass }
