import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { EmpireParams } from "@/model/starreach/ai/factions/types"
import { COMMANDS } from "@/model/starreach/commands"
import { GOVERNMENT } from "@/model/starreach/government"
import { POP_ETHICS } from "@/model/starreach/politics/factions/ethics"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const CONSTANTS = TABLES.factions().constants[0]
const AI_PROMOTE_AFTER_TRADITIONS = 1
const AI_PROMOTE_SAVING_MONTHS = 120

function held({ state, empire }: EmpireParams): Record<string, number> {
	return GOVERNMENT.ethicPoints({ government: state.governments[empire]! })
}

function shortfall({ state, empire }: EmpireParams): number {
	return CONSTANTS.promoteSuppressFactionUnityCost - state.stockpiles[empire]!.resources.unity
}

function affordable({ state, empire }: EmpireParams): boolean {
	return shortfall({ state, empire }) <= 0
}

function promotion({ state, empire }: EmpireParams): string | undefined {
	const points = Object.entries(held({ state, empire })).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
	const ledger = state.factions[empire]!
	if (ledger.promoted.length > 0 || points[0] === undefined) return undefined
	return ledger.list.filter((record) => record.ethic === points[0]![0]).sort((a, b) => b.support - a.support)[0]?.id
}

function suppression({ state, empire }: EmpireParams): string | undefined {
	const ethics = Object.keys(held({ state, empire }))
	const ledger = state.factions[empire]!
	return ledger.list.find(
		(record) =>
			!ledger.suppressed.includes(record.id) &&
			ethics.some((ethic) => POP_ETHICS.opposes({ left: ethic, right: record.ethic })) &&
			record.support > CONSTANTS.aiSuppressSupport &&
			record.approval < CONSTANTS.popFactionApprovalLow,
	)?.id
}

function saving({ state, empire }: EmpireParams): boolean {
	if (!POP_ETHICS.regular({ state, empire }) || promotion({ state, empire }) === undefined) return false
	const net = state.stockpiles[empire]!.net.unity
	return state.traditions[empire]!.taken.length >= AI_PROMOTE_AFTER_TRADITIONS && net > 0 && shortfall({ state, empire }) <= AI_PROMOTE_SAVING_MONTHS * net
}

function act({ state, empire }: EmpireParams): void {
	if (!affordable({ state, empire })) return
	const promote = promotion({ state, empire })
	if (promote !== undefined) {
		COMMANDS.apply({ state, command: { kind: "promote-faction", empire, faction: promote } })
		return
	}
	const suppress = suppression({ state, empire })
	if (suppress !== undefined) COMMANDS.apply({ state, command: { kind: "suppress-faction", empire, faction: suppress } })
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.factions.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		if (POP_ETHICS.regular({ state, empire })) act({ state, empire })
	}
}

export const AI_FACTIONS = { AI_PROMOTE_AFTER_TRADITIONS, AI_PROMOTE_SAVING_MONTHS, saving, step }
