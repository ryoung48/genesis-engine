import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { RNG } from "@/model/shared/random/rng"
import { FLAGS } from "@/model/starreach/flags"
import type { EmpireRef, StepRef } from "@/model/starreach/bio-ships/set/types"
import { TABLES } from "@/model/starreach/tables"

const FLAG = "uses_bio_ships"
const CONSTANTS = TABLES.bioShips().constants[0]

function uses({ state, empire }: EmpireRef): boolean {
	return FLAGS.value({ state, empire, flag: FLAG }) > 0
}

function excluded({ state, empire }: EmpireRef): boolean {
	const civics = state.governments[empire]!.civics
	return civics.some((civic) => CONSTANTS.excludedCivics.includes(civic)) || CONSTANTS.excludedOrigins.includes(state.empireTypes[empire]!.origin)
}

function weights({ state, empire }: EmpireRef): { bio: number; standard: number } {
	return { bio: excluded({ state, empire }) ? 0 : CONSTANTS.bioCultureWeight * CONSTANTS.bioCultures, standard: CONSTANTS.phenotypeWeight }
}

function roll({ state }: StepRef): void {
	for (let empire = 0; empire < state.species.length; empire++) {
		if (ACTOR_ROSTER.kindOf({ state, empire }) !== "regular") continue
		const { bio, standard } = weights({ state, empire })
		const rng = RNG.createStringRng({ seed: `${state.seed}:bio-set:${empire}` })
		if (rng.weightedChoice([{ v: true, w: bio }, { v: false, w: standard }])) FLAGS.raise({ state, empire, flag: FLAG })
	}
}

export const BIO_SET = { FLAG, weights, uses, roll }
