import { AI_PRIORITY } from "@/model/starreach/ai/diplomacy/priority"
import { WAYSTATION_PACT } from "@/model/starreach/diplomacy/relations/waystation-pact"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { EmbassyParams, EmpireParams, PactChoice, PactParams, PairParams } from "@/model/starreach/ai/diplomacy/types"
import { COMMANDS } from "@/model/starreach/commands"
import { ATTITUDES } from "@/model/starreach/diplomacy/attitudes"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { ACCEPTANCE } from "@/model/starreach/diplomacy/relations/acceptance"
import { ENVOYS } from "@/model/starreach/diplomacy/relations/envoys"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import type { PactKind } from "@/model/starreach/diplomacy/relations/types"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const CONSTANTS = TABLES.diplomacy().constants[0]
const PARTNERS_CONSIDERED = 5
const EMBASSY_PROPOSE_OPINION = 50 // action_embassy should_ai_propose opinion > 50 (00_actions.txt:5376)
const PACTS_PER_KIND = 1
const AI_MAX_PACTS = 3
const PACT_ORDER: readonly PactKind[] = ["embassy", "nap", "defensive-pact", "commercial", "research", "migration"]
const HELD_PACTS: readonly PactKind[] = ["nap", "commercial", "research", "defensive-pact", "migration"]

function contacts({ state, empire }: EmpireParams): number[] {
	const found: number[] = []
	for (let other = 0; other < state.galaxy.homes.length; other++) {
		if (other !== empire && RELATIONS.hasContact({ state, a: empire, b: other }) && !RELATIONS.atWar({ state, a: empire, b: other })) found.push(other)
	}
	return found
}

function liked({ state, empire }: EmpireParams): number[] {
	const rivals = new Set(RELATIONS.rivalsOf({ state, empire }))
	return contacts({ state, empire })
		.filter((other) => !rivals.has(other) && !RELATIONS.genocidal({ state, empire: other }))
		.map((other) => ({ other, opinion: OPINION.of({ state, holder: empire, target: other }) }))
		.sort((a, b) => b.opinion - a.opinion || a.other - b.other)
		.slice(0, PARTNERS_CONSIDERED)
		.map((entry) => entry.other)
}

function heldPacts({ state, empire }: EmpireParams): number {
	return HELD_PACTS.reduce((total, pact) => total + RELATIONS.partners({ state, empire, kind: pact }).length, 0)
}

function hasSlot({ state, empire, pact }: PactParams): boolean {
	return pact === "embassy" || (RELATIONS.partners({ state, empire, kind: pact }).length < PACTS_PER_KIND && heldPacts({ state, empire }) < AI_MAX_PACTS)
}

function proposesEmbassy({ state, empire, partner }: EmbassyParams): boolean {
	if (PERSONALITY.has({ state, empire, behaviour: "isolationist" }) || state.empireTypes[empire]!.origin === "nomadic-purger") return false
	return ATTITUDES.behaves({ state, holder: empire, target: partner, behaviour: "trade" }) && OPINION.of({ state, holder: empire, target: partner }) > EMBASSY_PROPOSE_OPINION
}

function allowedPact({ state, empire, pact }: PactParams): boolean {
	const personality = PERSONALITY.of({ state, empire })
	if (pact === "commercial") return personality.tradeWillingness >= CONSTANTS.minWillingnessToOfferTrade
	if (pact === "migration") return PERSONALITY.has({ state, empire, behaviour: "multispecies" })
	return true
}

function nextPact({ state, empire }: EmpireParams): PactChoice | null {
	for (const partner of liked({ state, empire })) {
		for (const pact of PACT_ORDER) {
			if (!allowedPact({ state, empire, pact }) || (pact === "embassy" && !proposesEmbassy({ state, empire, partner })) || !hasSlot({ state, empire, pact }) || !hasSlot({ state, empire: partner, pact })) continue
			if (ACCEPTANCE.evaluate({ state, action: pact, actor: empire, recipient: partner }).reason === null) return { pact, partner }
		}
	}
	return null
}

function waystationPartner({ state, empire }: EmpireParams): number | null { // M38 action_form_waystation_pact should_ai_propose weight (00_actions.txt:1850-1950); weight 0 never proposes
	let best: number | null = null
	let bestWeight = 0
	for (const other of contacts({ state, empire })) {
		const weight = WAYSTATION_PACT.proposeWeight({ state, actor: empire, recipient: other })
		if (weight <= bestWeight || ACCEPTANCE.evaluate({ state, action: "waystation", actor: empire, recipient: other }).reason !== null) continue
		best = other
		bestWeight = weight
	}
	return best
}

function matchEnvoy({ state, empire, target }: PairParams): void {
	const priority = AI_PRIORITY.of({ state, holder: empire, target })
	const wanted = priority === "rival" ? "harm" : priority === "friend" ? "improve" : null
	const current = ENVOYS.modeOf({ state, empire, target })
	if (current === wanted) return
	if (current !== null) COMMANDS.apply({ state, command: { kind: "recall-envoy", empire, target } })
	if (wanted !== null) COMMANDS.apply({ state, command: { kind: "assign-envoy", empire, target, mode: wanted } })
}

function matchRivalry({ state, empire, target }: PairParams): void {
	const priority = AI_PRIORITY.of({ state, holder: empire, target })
	const held = RELATIONS.holds({ state, kind: "rival", from: empire, to: target })
	if (priority === "rival" && !held) COMMANDS.apply({ state, command: { kind: "declare-rival", empire, target } })
	if (priority !== "rival" && held) COMMANDS.apply({ state, command: { kind: "end-rivalry", empire, target } })
}

function steerPriorities({ state, empire }: EmpireParams): void {
	for (let target = 0; target < state.galaxy.homes.length; target++) {
		if (target === empire || ACTOR_ROSTER.kindOf({ state, empire: target }) !== "regular" || !RELATIONS.hasContact({ state, a: empire, b: target })) continue
		AI_PRIORITY.review({ state, holder: empire, target })
		matchEnvoy({ state, empire, target })
		matchRivalry({ state, empire, target })
	}
}

function reviewPacts({ state, empire }: EmpireParams): void {
	for (const pact of HELD_PACTS) {
		for (const partner of RELATIONS.partners({ state, empire, kind: pact })) {
			const score = ACCEPTANCE.score({ state, action: pact, actor: partner, recipient: empire, existing: true })
			if (score < CONSTANTS.diploBreakThreshold) COMMANDS.apply({ state, command: { kind: "break-pact", empire, target: partner, pact } })
		}
	}
}

function reviewWaystation({ state, empire }: EmpireParams): void {
	for (const partner of RELATIONS.partners({ state, empire, kind: "waystation" })) {
		if (WAYSTATION_PACT.breakWeight({ state, actor: empire, partner }) > 0) COMMANDS.apply({ state, command: { kind: "break-pact", empire, target: partner, pact: "waystation" } })
	}
}

function act({ state, empire }: EmpireParams): void {
	reviewPacts({ state, empire })
	reviewWaystation({ state, empire })
	steerPriorities({ state, empire })
	const choice = nextPact({ state, empire })
	if (choice !== null) COMMANDS.apply({ state, command: { kind: "propose-pact", empire, target: choice.partner, pact: choice.pact } })
	const station = waystationPartner({ state, empire })
	if (station !== null) COMMANDS.apply({ state, command: { kind: "propose-pact", empire, target: station, pact: "waystation" } })
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		act({ state, empire })
	}
}

export const AI_DIPLOMACY = { AI_MAX_PACTS, step, liked }
