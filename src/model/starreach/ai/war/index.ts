import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { WAR_IN_HEAVEN } from "@/model/starreach/actors/war-in-heaven" // M52
import { AI_CLAIMS } from "@/model/starreach/ai/claims"
import type { EmpireParams, Preparation, TargetParams } from "@/model/starreach/ai/war/types"
import { AI_WAR_ARMIES } from "@/model/starreach/ai/war/armies"
import { AI_WAR_CAMPAIGN } from "@/model/starreach/ai/war/campaign"
import { AI_WAR_GOALS } from "@/model/starreach/ai/war/goals"
import { AI_WAR_NOMADS } from "@/model/starreach/ai/war/nomads"
import { AI_WAR_PEACE } from "@/model/starreach/ai/war/peace"
import { AI_WAR_TARGETS } from "@/model/starreach/ai/war/targets"
import { COMMANDS } from "@/model/starreach/commands"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import type { StepParams } from "@/model/starreach/tick/registry/types"
import { CASUS_BELLI } from "@/model/starreach/war/casus-belli"
import { WAR_RECORDS } from "@/model/starreach/war/records"

const AI_WAR_MIN_AGGRESSION = 1

function aggressive({ state, empire }: EmpireParams): boolean {
	return PERSONALITY.of({ state, empire }).aggressiveness >= AI_WAR_MIN_AGGRESSION
}

function subjugates({ state, empire, target }: TargetParams): boolean {
	return PERSONALITY.has({ state, empire, behaviour: "subjugator" }) && CASUS_BELLI.validate({ state, attacker: empire, defender: target, goal: "subjugation" }) === null
}

function expels({ state, empire, target }: TargetParams): boolean {
	return CASUS_BELLI.validate({ state, attacker: empire, defender: target, goal: "wipe-them-out" }) === null
}

function declare({ state, empire, target }: TargetParams): void {
	const fallback = subjugates({ state, empire, target }) ? "subjugation" : "conquest"
	const goal = AI_WAR_GOALS.pick({ state, empire, target, fallback })
	COMMANDS.apply({ state, command: { kind: "declare-war", empire, target, goal } })
}

function preparation({ state, empire }: EmpireParams): Preparation | undefined {
	const total = CASUS_BELLI.totalWarGoal({ state, empire })
	if (total === undefined && !aggressive({ state, empire })) return undefined
	const nomad = total === undefined ? AI_WAR_NOMADS.pick({ state, empire }) : undefined // M38g nomad-raid and expel-nomads need no claims
	if (nomad !== undefined && AI_WAR_TARGETS.ready({ state, empire, other: nomad.target })) return { total, target: nomad.target, nomad: nomad.goal }
	const target = AI_WAR_TARGETS.weakest({ state, empire })
	return target === undefined || !AI_WAR_TARGETS.ready({ state, empire, other: target }) ? undefined : { total, target, nomad: undefined }
}

function preparing({ state, empire }: EmpireParams): boolean {
	return WAR_RECORDS.warsOf({ state, empire }).length === 0 && preparation({ state, empire }) !== undefined
}

function prepare({ state, empire }: EmpireParams): void {
	if (WAR_IN_HEAVEN.noWars({ state })) return // M52 ai_no_wars
	const ready = preparation({ state, empire })
	if (ready === undefined) return
	const { total, target, nomad } = ready
	if (nomad !== undefined) {
		COMMANDS.apply({ state, command: { kind: "declare-war", empire, target, goal: nomad } })
		return
	}
	const goal = total ?? (expels({ state, empire, target }) ? "wipe-them-out" : undefined)
	if (goal !== undefined) {
		AI_WAR_ARMIES.recruit({ state, empire })
		if (AI_WAR_ARMIES.enough({ state, empire })) COMMANDS.apply({ state, command: { kind: "declare-war", empire, target, goal } })
		return
	}
	const subjugation = subjugates({ state, empire, target })
	if (!subjugation) AI_CLAIMS.prepare({ state, empire, target })
	AI_WAR_ARMIES.recruit({ state, empire })
	if (!AI_WAR_ARMIES.enough({ state, empire })) return
	if (subjugation || AI_CLAIMS.held({ state, empire, target }) > 0) declare({ state, empire, target })
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.stockpiles.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		if (state.wars.eliminated.includes(empire)) continue
		const wars = WAR_RECORDS.warsOf({ state, empire })
		if (wars.length === 0) prepare({ state, empire })
		for (const war of wars) {
			AI_WAR_CAMPAIGN.advance({ state, empire, war })
			AI_WAR_PEACE.negotiate({ state, empire, war })
		}
	}
}

export const AI_WAR = { AI_WAR_MIN_AGGRESSION, preparing, step }
