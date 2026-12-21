import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { CONDITIONS } from "@/model/starreach/conditions"
import { ENVOYS } from "@/model/starreach/diplomacy/relations/envoys"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { SHROUD_ATTUNEMENT } from "@/model/starreach/shroud/attunement"
import { SHROUD_AURAS } from "@/model/starreach/shroud/auras"
import { SHROUD_BREACH } from "@/model/starreach/shroud/breach"
import { SHROUD_CONTACT } from "@/model/starreach/shroud/contact"
import { SHROUD_CYCLE } from "@/model/starreach/shroud/cycle"
import { SHROUD_RECORDS } from "@/model/starreach/shroud/records"
import { SHROUD_DELVE } from "@/model/starreach/shroud/delve"
import { SHROUD_FLAGS } from "@/model/starreach/shroud/flags"
import { SHROUD_GREAT } from "@/model/starreach/shroud/great"
import { SHROUD_TRACKS } from "@/model/starreach/shroud/tracks"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { OFFERS } from "@/model/starreach/research/offers"
import type { ShroudActiveAccordRow } from "@/model/starreach/tables/types"
import type { AccordRef, ActivateAccordCommand, AssignPatronEnvoyCommand, EmpireRef, PatronRef, RecallPatronEnvoyCommand, ShroudParams, ShroudResult } from "@/model/starreach/shroud/types"
import { TABLES } from "@/model/starreach/tables"
import type { ConditionalModifiers } from "@/model/starreach/tables/types"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.shroud()
const C = TABLE.constants[0]
const MINORS = TABLE.patrons.filter((row) => row.category === "minor")
const YEAR_DAYS = 360
const WHISPERERS = "whisperers"
const LATENT_TRAIT = "latent-psionic"
const PSIONIC_TRAIT = "psionic"
const LATENT_MARKS = ["psionics-adopt", "psionics-shroud-adopt"]
const PSIONIC_MARKS = ["psionics-psionic-assimilation", "psionics-shroud-great-awakening"]
const MIN_COOLDOWN_MULT = 0.1 // scripted_modifier_mult_capped CAP, common/game_rules/00_rules.txt:3463

function unlocked({ state, empire }: EmpireRef): boolean {
	return state.shroud[empire]!.breached
}

function cooldown({ state, empire }: EmpireRef): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } }) as Record<string, number | undefined>
	return Math.max(1, C.delveCooldownDays * Math.max(MIN_COOLDOWN_MULT, 1 + (mods["shroud-delve-cooldown"] ?? 0) + state.shroud[empire]!.cooldownCut))
}

function confirmed({ state, empire }: EmpireRef): boolean {
	const held = state.shroud[empire]!
	return held.patron !== "" && state.day >= held.patronDay + C.confirmationDays
}

function validate({ state, command }: ShroudParams): ShroudResult {
	const held = state.shroud[command.empire]
	if (held === undefined) return { accepted: false, reason: "invalid-empire" }
	const { empire } = command
	if (!held.breached) return { accepted: false, reason: "shroud-locked" }
	if (command.kind === "answer-great-patron") return SHROUD_GREAT.validate({ state, empire, accept: command.accept, replace: command.replace })
	if (command.kind === "delve-shroud") return state.day < held.readyDay ? { accepted: false, reason: "shroud-cooldown" } : { accepted: true }
	if (command.kind === "activate-accord") return validateAccord({ state, command })
	if (command.kind === "assign-patron-envoy" || command.kind === "recall-patron-envoy") return validateEnvoy({ state, command })
	const row = SHROUD_ATTUNEMENT.row({ patron: command.patron })
	const bound = command.patron === WHISPERERS && held.replaced !== ""
	if (row === undefined || (row.category !== "major" && !bound)) return { accepted: false, reason: "unknown-patron" }
	if (held.patron !== "") return { accepted: false, reason: "patron-held" }
	return SHROUD_ATTUNEMENT.covenantReady({ state, empire, patron: command.patron }) ? { accepted: true } : { accepted: false, reason: "patron-too-far" }
}

function validateEnvoy({ state, command }: ShroudParams & { command: AssignPatronEnvoyCommand | RecallPatronEnvoyCommand }): ShroudResult {
	const { empire, patron } = command
	const held = state.shroud[empire]!
	const row = SHROUD_ATTUNEMENT.row({ patron })
	if (row === undefined || row.category !== "major") return { accepted: false, reason: "unknown-patron" }
	const placed = held.envoys.find((envoy) => envoy.patron === patron)
	if (command.kind === "recall-patron-envoy") {
		if (placed === undefined) return { accepted: false, reason: "no-envoy" }
		return state.day < placed.since + C.envoyLockDays ? { accepted: false, reason: "envoy-locked" } : { accepted: true }
	}
	if (SHROUD_CONTACT.relation({ state, empire, patron }) === "none") return { accepted: false, reason: "patron-unknown" }
	if (held.patron === patron) return { accepted: false, reason: "patron-held" }
	if (held.envoys.some((envoy) => { const other = SHROUD_ATTUNEMENT.row({ patron: envoy.patron })!; return other.x === -row.x && other.y === -row.y })) return { accepted: false, reason: "opposing-envoy" }
	return ENVOYS.free({ state, empire }) > 0 ? { accepted: true } : { accepted: false, reason: "no-free-envoy" }
}

function accordOf({ patron, accord }: { patron: string; accord: string }): ShroudActiveAccordRow | undefined {
	return SHROUD_ATTUNEMENT.row({ patron })?.active.find((row) => row.id === accord)
}

function accordReady({ state, empire, patron, accord }: AccordRef): number {
	const row = accordOf({ patron, accord })!
	return state.shroud[empire]!.accords[accord] ?? state.shroud[empire]!.patronDay + row.firstCooldown
}

function validateAccord({ state, command }: ShroudParams & { command: ActivateAccordCommand }): ShroudResult {
	const { empire, patron, accord } = command
	const held = state.shroud[empire]!
	if (held.patron !== patron) return { accepted: false, reason: "no-covenant" }
	const row = accordOf({ patron, accord })
	if (row === undefined) return { accepted: false, reason: "unknown-accord" }
	if (state.day < accordReady({ state, empire, patron, accord })) return { accepted: false, reason: "accord-cooldown" }
	const stock = state.stockpiles[empire]!.resources as Record<string, number>
	if (row.costs.some((cost) => (stock[cost.resource] ?? 0) < cost.amount)) return { accepted: false, reason: "accord-unaffordable" }
	SHROUD_FLAGS.refresh({ state, empire })
	if (!CONDITIONS.evaluate({ predicate: row.possible, context: OFFERS.context({ state, empire }) })) return { accepted: false, reason: "accord-unavailable" }
	return { accepted: true }
}

function activate({ state, empire, patron, accord }: AccordRef): void {
	const row = accordOf({ patron, accord })!
	const stock = state.stockpiles[empire]!.resources as Record<string, number>
	for (const cost of row.costs) stock[cost.resource] = (stock[cost.resource] ?? 0) - cost.amount
	state.shroud[empire]!.accords[accord] = state.day + row.cooldown
	SHROUD_DELVE.begin({ state, empire })
	SHROUD_DELVE.run({ state, empire, ops: row.ops, rng: EVENT_ROLLS.rng({ state, key: `shroud-accord:${empire}:${accord}:${state.day}` }) })
	MODIFIERS.invalidate()
}

function wanted({ state, empire, patron, accord }: AccordRef): boolean {
	const row = accordOf({ patron, accord })!
	SHROUD_FLAGS.refresh({ state, empire })
	return CONDITIONS.evaluate({ predicate: row.ai, context: OFFERS.context({ state, empire }) })
}

function bind({ state, empire, patron }: PatronRef): void {
	const held = state.shroud[empire]!
	held.patron = patron
	held.patronDay = state.day
	held.envoys = held.envoys.filter((envoy) => envoy.patron !== patron)
	MODIFIERS.invalidate()
}

function delve({ state, empire }: EmpireRef): void {
	const held = state.shroud[empire]!
	held.readyDay = state.day + cooldown({ state, empire })
	SHROUD_DELVE.begin({ state, empire })
	SHROUD_DELVE.pre({ state, empire })
	const rng = SHROUD_DELVE.rngOf({ state, empire })
	const special = SHROUD_DELVE.onDelve({ state, empire, rng })
	const met = special === "" ? SHROUD_CONTACT.delveEncounter({ state, empire, rng }) : ""
	const event = special !== "" ? special : met === "" ? SHROUD_DELVE.failed({ state, empire, rng }) : `contact:${met}`
	held.log.push({ day: state.day, event })
	MODIFIERS.invalidate()
}

function apply({ state, command }: ShroudParams): void {
	const { empire } = command
	if (command.kind === "answer-great-patron") SHROUD_GREAT.apply({ state, empire, accept: command.accept, replace: command.replace })
	else if (command.kind === "contact-patron") bind({ state, empire, patron: command.patron })
	else if (command.kind === "activate-accord") activate({ state, empire, patron: command.patron, accord: command.accord })
	else if (command.kind === "assign-patron-envoy") state.shroud[empire]!.envoys.push({ patron: command.patron, since: state.day })
	else if (command.kind === "recall-patron-envoy") state.shroud[empire]!.envoys = state.shroud[empire]!.envoys.filter((envoy) => envoy.patron !== command.patron)
	else delve({ state, empire })
}

function trait({ state, empire }: EmpireRef): void {
	const marks = state.traditions[empire]!.marks
	const traits = state.species[empire]!.traits
	const upgraded = PSIONIC_MARKS.some((mark) => marks.includes(mark))
	const latent = LATENT_MARKS.some((mark) => marks.includes(mark))
	if (upgraded && !traits.includes(PSIONIC_TRAIT)) {
		state.species[empire]!.traits = [...traits.filter((id) => id !== LATENT_TRAIT), PSIONIC_TRAIT]
		MODIFIERS.invalidate()
	} else if (latent && !upgraded && !traits.includes(LATENT_TRAIT) && !traits.includes(PSIONIC_TRAIT)) {
		state.species[empire]!.traits = [...traits, LATENT_TRAIT]
		MODIFIERS.invalidate()
	}
}

function confirm({ state, empire }: EmpireRef): void {
	const held = state.shroud[empire]!
	if (!confirmed({ state, empire })) return
	const mark = SHROUD_ATTUNEMENT.row({ patron: held.patron })!.confirmTech
	const owned = state.techs[empire]!
	if (mark !== "" && !owned.includes(mark)) owned.push(mark)
}

function pay({ state, empire }: EmpireRef): void {
	const held = state.shroud[empire]!
	for (const envoy of held.envoys) SHROUD_ATTUNEMENT.add({ state, empire, patron: envoy.patron, amount: C.envoyAttunement })
	if (held.envoys.length > 0 && C.envoyAttunement > 0) SHROUD_AURAS.onAttunementGained({ state, empire })
}

function aiBonus({ state, empire }: EmpireRef): void {
	const held = state.shroud[empire]!
	if (!held.breached || !ACTOR_ROSTER.runsAi({ state, empire })) return
	if (held.bonusDay === 0) held.bonusDay = state.day + YEAR_DAYS
	if (state.day < held.bonusDay) return
	held.bonusDay += YEAR_DAYS
	const patron = SHROUD_TRACKS.preferred({ state, empire })
	if (SHROUD_CONTACT.relation({ state, empire, patron }) !== "completed") return
	SHROUD_ATTUNEMENT.add({ state, empire, patron, amount: C.aiBonusAttunement })
	SHROUD_AURAS.onAttunementGained({ state, empire })
}

function ended({ state, empire, patron }: PatronRef): void {
	const ops = TABLE.delve.minorEnd[patron]
	if (ops !== undefined) SHROUD_DELVE.run({ state, empire, ops, rng: EVENT_ROLLS.rng({ state, key: `shroud-end:${empire}:${patron}` }) })
}

function advance({ state, empire }: EmpireRef): void {
	trait({ state, empire })
	SHROUD_BREACH.advance({ state, empire })
	const held = state.shroud[empire]!
	if (!held.accessed) return
	SHROUD_ATTUNEMENT.refresh({ state, empire })
	SHROUD_TRACKS.advance({ state, empire })
	for (const patron of SHROUD_CONTACT.advance({ state, empire })) ended({ state, empire, patron })
	SHROUD_GREAT.month({ state, empire })
	pay({ state, empire })
	aiBonus({ state, empire })
	confirm({ state, empire })
	SHROUD_DELVE.due({ state, empire })
	MODIFIERS.invalidate()
}

function surged({ state }: StepParams): void {
	for (const record of SHROUD_AURAS.drain({ state })) {
		const ops = TABLES.auras().surges[record.type]
		if (ops !== undefined) SHROUD_DELVE.run({ state, empire: record.empire, ops, rng: EVENT_ROLLS.rng({ state, key: `aura-surge:${record.empire}:${record.system}:${state.day}` }) })
	}
}

function month({ state }: StepParams): void {
	for (let empire = 0; empire < state.shroud.length; empire++) advance({ state, empire })
	SHROUD_AURAS.month({ state })
	surged({ state })
}

function rows({ state, empire }: EmpireRef): ConditionalModifiers[] {
	const held = state.shroud[empire]!
	const result: ConditionalModifiers[] = []
	const passive = held.cycle ? [] : [...SHROUD_ATTUNEMENT.ids().filter((patron) => patron !== held.replaced), ...(held.replaced === "" ? [] : [WHISPERERS])]
	for (const patron of passive) result.push(...SHROUD_ATTUNEMENT.row({ patron })!.passive.slice(0, SHROUD_ATTUNEMENT.accords({ state, empire, patron })).flatMap((accord) => accord.modifiers))
	if (held.patron !== "") result.push(...SHROUD_ATTUNEMENT.row({ patron: held.patron })!.covenant)
	if (held.cycle) return result
	for (const row of MINORS) {
		if (SHROUD_CONTACT.relation({ state, empire, patron: row.id }) !== "completed") continue
		for (const accord of row.passive.slice(0, SHROUD_ATTUNEMENT.accords({ state, empire, patron: row.id }))) result.push(...accord.modifiers)
	}
	return result
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" && scope.kind !== "area") return {}
	const held = state.shroud[scope.empire]
	if (held === undefined || !held.accessed) return {}
	const sum: Record<string, number> = {}
	const context = EMPIRE_TYPES.context({ species: state.species[scope.empire]!, government: state.governments[scope.empire]!, origin: state.empireTypes[scope.empire]!.origin })
	for (const row of rows({ state, empire: scope.empire })) {
		if (!CONDITIONS.evaluate({ predicate: row.when, context })) continue
		for (const entry of row.modifiers) sum[entry.key] = (sum[entry.key] ?? 0) + entry.value
	}
	return sum as ModifierSet
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Shroud patrons", source: modifierSource }, { label: "Psionic auras", source: SHROUD_AURAS.modifierSource }],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [SHROUD_RECORDS.seed],
}

export const SHROUD = { scriptedRule: SHROUD_CYCLE.scriptedRule, wanted, registration, validate, apply, unlocked, cooldown, confirmed }
