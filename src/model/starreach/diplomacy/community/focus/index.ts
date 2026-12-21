import { CONDITIONS } from "@/model/starreach/conditions"
import type { EmpireContext } from "@/model/starreach/conditions/types"
import { ENACTMENT } from "@/model/starreach/diplomacy/community/effects"
import type { FocusRef, RowRef } from "@/model/starreach/diplomacy/community/focus/types"
import { GALACTIC } from "@/model/starreach/diplomacy/community/galactic"
import { GRANTS } from "@/model/starreach/grants"
import { TABLES } from "@/model/starreach/tables"

const ROWS = TABLES.community().focuses

function context({ state }: FocusRef): EmpireContext {
	return CONDITIONS.empire({ galactic: GALACTIC.world({ state }) })
}

function fulfil({ state, row }: RowRef): void {
	const { community } = state
	for (const empire of community.members) GRANTS.apply({ state, empire, income: [], flat: row.rewards })
	ENACTMENT.run({ state, effects: row.effects, target: -1 })
	community.focusDone.push(row.id)
	community.revision += 1
}

function month({ state }: FocusRef): void {
	const { community } = state
	if (!community.formed) return
	const held = context({ state })
	const wasActive = community.focusActive
	community.focusActive = ROWS.filter((row) => CONDITIONS.evaluate({ predicate: row.potential, context: held })).map((row) => row.id)
	for (const row of ROWS) {
		const done = community.focusDone.includes(row.id)
		const reached = CONDITIONS.evaluate({ predicate: row.trigger, context: held })
		if (!reached && done) community.focusDone = community.focusDone.filter((id) => id !== row.id)
		else if (reached && !done && (wasActive.includes(row.id) || community.focusActive.includes(row.id))) fulfil({ state, row })
	}
}

function active({ state }: FocusRef): string[] {
	return state.community.focusActive
}

export const GALACTIC_FOCUS = { month, active }
