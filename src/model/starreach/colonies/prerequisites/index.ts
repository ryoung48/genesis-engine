import type { MetParams } from "@/model/starreach/colonies/prerequisites/types"

function met({ state, empire, techs }: MetParams): boolean {
	const researched = state.techs[empire] ?? []
	return techs.every((tech) => researched.includes(tech))
}

export const PREREQUISITES = { met }
