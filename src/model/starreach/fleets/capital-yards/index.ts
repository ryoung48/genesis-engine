import type { KindRef, YardsKindRef, YardsRef } from "@/model/starreach/fleets/capital-yards/types"

const BUILDING = "capital-yards"
const NEEDING_HULLS = ["titan", "colossus", "juggernaut", "bio-titan"] // M35

function required({ kind }: KindRef): boolean {
	return NEEDING_HULLS.includes(kind)
}

function held({ state, empire }: YardsRef): boolean {
	return state.starbases.bases.some((base) => base.empire === empire && base.buildings.includes(BUILDING))
}

function allows({ state, empire, kind }: YardsKindRef): boolean {
	return !required({ kind }) || held({ state, empire })
}

export const CAPITAL_YARDS = { BUILDING, required, held, allows }
