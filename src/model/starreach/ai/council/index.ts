import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { CHOICE } from "@/model/starreach/ai/choice"
import type { EmpireParams, LeaderRef, PickParams, SeatParams } from "@/model/starreach/ai/council/types"
import { COMMANDS } from "@/model/starreach/commands"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import type { Leader } from "@/model/starreach/leaders/types"
import { COUNCIL } from "@/model/starreach/politics/council"
import { COUNCIL_NODES } from "@/model/starreach/politics/council/nodes"
import { OFFERS } from "@/model/starreach/research/offers"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const SUBCLASS_WEIGHT = 100
const TRAIT_TIER_WEIGHT = 10

function weight({ leader }: LeaderRef): number {
	const traits = leader.traits.flatMap((id) => {
		const row = PROGRESSION.TRAIT_BY_ID.get(id)
		if (row === undefined || row.council.fixed.length + row.council.triggered.length === 0) return []
		return [row.tier === "subclass" ? SUBCLASS_WEIGHT : row.rank * (row.tier === "negative" ? -TRAIT_TIER_WEIGHT : TRAIT_TIER_WEIGHT)]
	})
	return traits.reduce((sum, value) => sum + value, leader.level)
}

function best({ candidates }: PickParams): Leader | undefined {
	return [...candidates].sort((a, b) => weight({ leader: b }) - weight({ leader: a }) || a.id - b.id)[0]
}

function fill({ state, empire, row }: SeatParams): void {
	if (COUNCIL.holder({ state, empire, position: row.id }) !== undefined) return
	const free = state.leaders[empire]!.roster.filter(
		(leader) => row.classes.includes(leader.class) && !leader.isRuler && !leader.isHeir && leader.council === "",
	)
	const pick = best({ candidates: free })
	if (pick !== undefined) COMMANDS.apply({ state, command: { kind: "assign-councilor", empire, leader: pick.id, position: row.id } })
}

function choose({ state, empire }: EmpireParams): void {
	if (state.council[empire]!.agenda !== "") return
	const agenda = CHOICE.best({ context: OFFERS.context({ state, empire }), options: COUNCIL.agendas({ state, empire }).filter((row) => row.restores.length === 0 || COUNCIL_NODES.worthRestoring({ state, empire, row })) })
	if (agenda !== undefined) COMMANDS.apply({ state, command: { kind: "set-agenda", empire, agenda } })
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.council.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		for (const row of COUNCIL.seats({ state, empire })) fill({ state, empire, row })
		choose({ state, empire })
	}
}

export const AI_COUNCIL = { step }
