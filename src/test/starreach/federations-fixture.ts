import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import type { Federation } from "@/model/starreach/diplomacy/federations/types"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import type { GameState } from "@/model/starreach/state/types"
import { bordering } from "@/test/starreach/fleets-fixture"

export function calm({ state }: { state: GameState }): void {
	for (const government of state.governments) government.civics = government.civics.filter((civic) => !RELATIONS.GENOCIDAL_CIVICS.includes(civic))
	state.relations.personalities.fill("balanced")
	state.relations.strength.fill(0)
}

export function friends({ state, a, b }: { state: GameState; a: number; b: number }): void {
	RELATIONS.meet({ state, a, b })
	bordering({ state, a, b })
	RELATIONS.add({ state, kind: "defensive-pact", from: a, to: b })
	RELATIONS.add({ state, kind: "embassy", from: a, to: b })
	RELATIONS.add({ state, kind: "embassy", from: b, to: a })
	state.relations.trust[RELATIONS.index({ state, holder: a, target: b })] = 60
	state.relations.trust[RELATIONS.index({ state, holder: b, target: a })] = 60
	OPINION.setRecord({ state, holder: a, target: b, modifier: "supported-resolution", value: 300 })
	OPINION.setRecord({ state, holder: b, target: a, modifier: "supported-resolution", value: 300 })
}

export function federate({ state, members, type }: { state: GameState; members: number[]; type: string }): Federation {
	const [founder, partner, ...rest] = members as [number, number, ...number[]]
	friends({ state, a: founder, b: partner })
	const federation = FEDERATIONS.create({ state, type, founder, partner })
	for (const empire of rest) {
		for (const other of members) if (other !== empire) RELATIONS.meet({ state, a: empire, b: other })
		FEDERATIONS.join({ state, federation, empire })
	}
	return federation
}
