import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { RIVALRY } from "@/model/starreach/diplomacy/relations/rivalry"
import { ACCEPTANCE } from "@/model/starreach/diplomacy/relations/acceptance"
import type { BreakRef, ContactCheckRef, DiplomacyParams, DiplomacyResult, EnvoyCheckRef } from "@/model/starreach/diplomacy/relations/actions/types"
import { ENVOYS } from "@/model/starreach/diplomacy/relations/envoys"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { TRUST } from "@/model/starreach/diplomacy/relations/trust"
import type { DiplomacyRejection, PactKind } from "@/model/starreach/diplomacy/relations/types"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.diplomacy().constants[0]
const RIVAL_DAYS = CONSTANTS.minRivalYears * PROGRESSION.DAYS_PER_YEAR
const BROKEN: Partial<Record<PactKind, string>> = {
	nap: "broke-nap",
	"defensive-pact": "broke-defensive-pact",
	research: "broke-research",
	commercial: "broke-commercial",
	migration: "broke-migration",
	guarantee: "broke-guarantee",
}

const RIVAL_STANCES = ["diplo-stance-supremacist", "diplo-stance-animosity"]

const ok: DiplomacyResult = { accepted: true }

function reject(reason: DiplomacyRejection): DiplomacyResult {
	return { accepted: false, reason }
}

function pairProblem({ state, empire, target }: ContactCheckRef): DiplomacyRejection | null {
	if (state.stockpiles[empire] === undefined || state.stockpiles[target] === undefined) return "invalid-empire"
	if (empire === target) return "same-empire"
	if (!RELATIONS.hasContact({ state, a: empire, b: target })) return "no-contact"
	return null
}

function harming({ state, empire, target }: ContactCheckRef): boolean {
	return ENVOYS.modeOf({ state, empire, target }) === "harm"
}

function allied({ state, empire, target }: ContactCheckRef): boolean {
	return (["defensive-pact", "federation"] as const).some((kind) => RELATIONS.holds({ state, kind, from: empire, to: target })) || RELATIONS.holds({ state, kind: "subject", from: empire, to: target }) || RELATIONS.holds({ state, kind: "subject", from: target, to: empire })
}

function stanceAllows({ state, empire, target }: ContactCheckRef): boolean {
	const flagged = [empire, target].some((side) => (state.policies[side]?.flags ?? []).some((flag) => RIVAL_STANCES.includes(flag)))
	const fallen = [empire, target].some((side) => ["fallen", "awakened"].includes(ACTOR_ROSTER.kindOf({ state, empire: side })))
	return flagged || fallen || RELATIONS.holds({ state, kind: "rival", from: target, to: empire })
}

function validateRival({ state, empire, target }: ContactCheckRef): DiplomacyResult {
	if (RELATIONS.holds({ state, kind: "rival", from: empire, to: target })) return reject("already-held")
	if (RELATIONS.genocidal({ state, empire })) return reject("genocidal")
	if (allied({ state, empire, target })) return reject("allied")
	if (RIVALRY.full({ state, empire })) return reject("rival-slots-full")
	const hostile = RELATIONS.atWar({ state, a: empire, b: target }) || harming({ state, empire, target })
	const terrible = OPINION.of({ state, holder: empire, target }) <= CONSTANTS.opinionTerrible
	return hostile || terrible || stanceAllows({ state, empire, target }) ? ok : reject("opinion-too-high")
}

function validateInsult({ state, empire, target }: ContactCheckRef): DiplomacyResult {
	const hostile = RELATIONS.atWar({ state, a: empire, b: target }) || harming({ state, empire, target })
	return hostile || OPINION.of({ state, holder: empire, target }) <= CONSTANTS.opinionPoor ? ok : reject("opinion-too-high")
}

function validateEnvoy({ state, empire, target, mode }: EnvoyCheckRef): DiplomacyResult {
	if (RELATIONS.atWar({ state, a: empire, b: target })) return reject("at-war")
	if (mode === "improve" && (RELATIONS.genocidal({ state, empire }) || RELATIONS.genocidal({ state, empire: target }))) return reject("genocidal")
	if (ENVOYS.modeOf({ state, empire, target }) === null && ENVOYS.free({ state, empire }) <= 0) return reject("no-envoy")
	return ok
}

function validateBreak({ state, empire, target, pact }: BreakRef): DiplomacyResult {
	if (!RELATIONS.holds({ state, kind: pact, from: empire, to: target })) return reject("not-held")
	if (pact === "defensive-pact" && RELATIONS.atWar({ state, a: empire, b: target })) return reject("at-war")
	return ok
}

function validateEndRivalry({ state, empire, target }: ContactCheckRef): DiplomacyResult {
	const record = RELATIONS.recordOf({ state, kind: "rival", from: empire, to: target })
	if (record === undefined) return reject("not-held")
	return state.day - record.day >= RIVAL_DAYS ? ok : reject("too-soon")
}

function validate({ state, command }: DiplomacyParams): DiplomacyResult {
	const { empire, target } = command
	const problem = pairProblem({ state, empire, target })
	if (problem !== null) return reject(problem)
	switch (command.kind) {
		case "propose-pact": {
			const { reason } = ACCEPTANCE.evaluate({ state, action: command.pact, actor: empire, recipient: target })
			return reason === null ? ok : reject(reason)
		}
		case "break-pact":
			return validateBreak({ state, empire, target, pact: command.pact })
		case "declare-rival":
			return validateRival({ state, empire, target })
		case "end-rivalry":
			return validateEndRivalry({ state, empire, target })
		case "insult":
			return validateInsult({ state, empire, target })
		case "close-borders":
			if (RELATIONS.atWar({ state, a: empire, b: target })) return reject("at-war")
			return RELATIONS.holds({ state, kind: "closed-borders", from: empire, to: target }) ? reject("already-held") : ok
		case "open-borders":
			return RELATIONS.holds({ state, kind: "closed-borders", from: empire, to: target }) ? ok : reject("not-held")
		case "assign-envoy":
			return validateEnvoy({ state, empire, target, mode: command.mode })
		case "recall-envoy":
			return ENVOYS.modeOf({ state, empire, target }) === null ? reject("not-held") : ok
	}
}

function applyBreak({ state, empire, target, pact }: BreakRef): void {
	RELATIONS.remove({ state, kind: pact, from: empire, to: target })
	const modifier = BROKEN[pact]
	if (modifier !== undefined) OPINION.add({ state, holder: target, target: empire, modifier })
}

function apply({ state, command }: DiplomacyParams): void {
	const { empire, target } = command
	switch (command.kind) {
		case "propose-pact":
			RELATIONS.add({ state, kind: command.pact, from: empire, to: target })
			return
		case "break-pact":
			return applyBreak({ state, empire, target, pact: command.pact })
		case "declare-rival":
			RELATIONS.add({ state, kind: "rival", from: empire, to: target })
			return
		case "end-rivalry":
			RELATIONS.remove({ state, kind: "rival", from: empire, to: target })
			return
		case "insult":
			OPINION.add({ state, holder: target, target: empire, modifier: "insult" })
			TRUST.add({ state, holder: target, target: empire, amount: -CONSTANTS.insultTrustLoss })
			return
		case "close-borders":
			RELATIONS.add({ state, kind: "closed-borders", from: empire, to: target })
			return
		case "open-borders":
			RELATIONS.remove({ state, kind: "closed-borders", from: empire, to: target })
			return
		case "assign-envoy":
			ENVOYS.assign({ state, empire, target, mode: command.mode })
			return
		case "recall-envoy":
			ENVOYS.recall({ state, empire, target })
			return
	}
}

export const DIPLOMACY_ACTIONS = { validate, apply }

