import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { EmpireParams, ProposalParams, ScoreParams } from "@/model/starreach/ai/community/types"
import { COMMANDS } from "@/model/starreach/commands"
import type { CommandParams } from "@/model/starreach/commands/types"
import { OFFICES } from "@/model/starreach/diplomacy/community/offices"
import { QUEUE } from "@/model/starreach/diplomacy/community/queue"
import { RESOLUTIONS } from "@/model/starreach/diplomacy/community/resolutions"
import { DIPLOMATIC_WEIGHT } from "@/model/starreach/diplomacy/community/weight"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const CONSTANTS = TABLES.community().constants[0]

function tryCommand({ state, command }: CommandParams): boolean {
	if (!COMMANDS.validate({ state, command }).accepted) return false
	COMMANDS.apply({ state, command })
	return true
}

function propose({ state, empire, minimum }: ProposalParams): boolean {
	const options = RESOLUTIONS.proposable({ state, empire })
		.filter((option) => option.weight >= minimum)
		.sort((a, b) => b.weight - a.weight || a.id.localeCompare(b.id))
	return options.some((option) => tryCommand({ state, command: { kind: "propose-resolution", empire, resolution: option.id, target: option.target } }))
}

function proposals({ state }: StepParams): void {
	const { community } = state
	const ranked = community.members.map((empire) => ({ empire, weight: DIPLOMATIC_WEIGHT.of({ state, empire }) })).sort((a, b) => b.weight - a.weight || a.empire - b.empire)
	for (const entry of ranked) {
		if (!QUEUE.pending({ state, empire: entry.empire })) propose({ state, empire: entry.empire, minimum: CONSTANTS.resolutionVoteProposeThreshold })
	}
}

function votes({ state }: StepParams): void {
	QUEUE.reviewAll({ state })
	const { floor } = state.community
	if (floor !== null) QUEUE.review({ state, entry: floor, onFloor: true })
}

function scoreOf({ state, empire, entry }: ScoreParams): number {
	return RESOLUTIONS.score({ state, empire, proposer: entry.proposer, id: entry.id, target: entry.target })
}

function vetoes({ state }: StepParams): void {
	const floor = state.community.floor
	if (floor === null) return
	for (const empire of state.community.council) {
		if (scoreOf({ state, empire, entry: floor }) >= CONSTANTS.resolutionVoteVetoThreshold) continue
		if (tryCommand({ state, command: { kind: "veto-resolution", empire } })) return
	}
}

function emergencies({ state }: StepParams): void {
	const { community } = state
	if (community.floor !== null || community.queue.length === 0) return
	for (const empire of community.council) {
		const loved = community.queue
			.filter((entry) => entry.proposer !== empire)
			.map((entry) => ({ entry, score: scoreOf({ state, empire, entry }) }))
			.filter((item) => item.score >= CONSTANTS.resolutionVoteEmergencyThreshold)
			.sort((a, b) => b.score - a.score || a.entry.id.localeCompare(b.entry.id))
		if (loved.some((item) => tryCommand({ state, command: { kind: "emergency-measure", empire, resolution: item.entry.id } }))) return
	}
}

function freezes({ state }: StepParams): void {
	const empire = OFFICES.custodian({ state })
	if (empire === OFFICES.NONE || state.community.floor !== null) return
	const [head, next] = QUEUE.ranked({ state })
	if (head === undefined || next === undefined) return
	if (scoreOf({ state, empire, entry: next }) - scoreOf({ state, empire, entry: head }) >= CONSTANTS.resolutionVoteFreezeThresholdDelta) tryCommand({ state, command: { kind: "freeze-resolution", empire, resolution: head.id } })
}

function joins({ state, empire }: EmpireParams): void {
	tryCommand({ state, command: { kind: "join-community", empire } })
}

function step(params: StepParams): void {
	const { state } = params
	if (!state.community.formed) return
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		joins({ state, empire })
	}
	proposals(params)
	votes(params)
	vetoes(params)
	emergencies(params)
	freezes(params)
}

export const AI_COMMUNITY = { step }
