import { FLAGS } from "@/model/starreach/flags"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import type { EmpireRef, ImmortalParams, MutationParams, MutationResult } from "@/model/starreach/mutation/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const SWAPS = TABLES.mutation().swaps.map((row) => ({ ...row, sum: TABLES.sumModifiers(row.modifiers) }))
const FLAG = "bio_mutation"
const FINISH = "mutation-finish"
const EVOPRED = "evolutionary-predators"
const OLIGARCHIC = "council"
const ORGANIC = ["biological", "lithoid"]

function active({ state, empire }: EmpireRef): boolean {
	return FLAGS.value({ state, empire, flag: FLAG }) > 0
}

function authorityOf({ state, empire }: EmpireRef): string {
	return state.governments[empire]!.authority
}

function immortal({ state, empire, council }: ImmortalParams): boolean {
	if (council === "" || !active({ state, empire }) || state.empireTypes[empire]!.origin !== EVOPRED || authorityOf({ state, empire }) !== OLIGARCHIC) return false
	return ORGANIC.includes(state.species[empire]!.archetype)
}

function month({ state }: StepParams): void {
	const { offers, declined } = state.mutation
	state.traditions.forEach((ledger, empire) => {
		if (!ledger.marks.includes(FINISH) || active({ state, empire }) || offers.includes(empire) || declined.includes(empire)) return
		offers.push(empire)
	})
}

function ai({ state }: StepParams): void {
	for (const empire of [...state.mutation.offers]) {
		const accept = STATE.rng({ state }).random() < 0.5
		apply({ state, command: { kind: "choose-mutation-ascension", empire, accept } })
	}
}

function validate({ state, command }: MutationParams): MutationResult {
	if (state.stockpiles[command.empire] === undefined) return { accepted: false, reason: "invalid-empire" }
	return state.mutation.offers.includes(command.empire) ? { accepted: true } : { accepted: false, reason: "no-offer" }
}

function apply({ state, command }: MutationParams): void {
	const { empire } = command
	state.mutation.offers = state.mutation.offers.filter((entry) => entry !== empire)
	if (!command.accept) {
		state.mutation.declined.push(empire)
		return
	}
	FLAGS.raise({ state, empire, flag: FLAG })
	MODIFIERS.invalidate()
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" || !active({ state, empire: scope.empire })) return {}
	const evopred = state.empireTypes[scope.empire]!.origin === EVOPRED
	const nomadic = state.governments[scope.empire]!.nomadic === true ? "yes" : "no"
	const row = SWAPS.find((swap) => swap.authority === authorityOf({ state, empire: scope.empire }) && swap.evopred === evopred && (swap.nomadic === "any" || swap.nomadic === nomadic))
	return (row?.sum ?? {}) as ModifierSet
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Mutation", source: modifierSource }],
	aiSteps: [ai],
	monthlySteps: [month],
	generationSteps: [],
}

export const MUTATION = { registration, active, immortal, validate, apply }
