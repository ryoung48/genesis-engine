import { AI_AUTOMATION } from "@/model/starreach/ai/economy/automation"
import type { AssignParams, ChooseParams } from "@/model/starreach/ai/economy/designation/types"
import { COLONY } from "@/model/starreach/colonies"
import { CONDITIONS } from "@/model/starreach/conditions"
import { COLONY_CONTEXT } from "@/model/starreach/sectors/context"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { TABLES } from "@/model/starreach/tables"

const ROWS = TABLES.designations().designations

function choose({ state, colony, goal }: ChooseParams): string | undefined {
	const context = COLONY_CONTEXT.of({ state, colony })
	let best: string | undefined
	let narrowest = Number.POSITIVE_INFINITY
	for (const row of ROWS) {
		if (!CONDITIONS.evaluate({ predicate: row.potential, context })) continue
		const focus = AI_AUTOMATION.focusAs({ state, colony, designation: row.id })
		if (!focus.has(goal) || focus.size >= narrowest) continue
		if (AI_AUTOMATION.proposeAs({ state, colony, designation: row.id }) === undefined) continue
		best = row.id
		narrowest = focus.size
	}
	return best
}

function serves({ state, colony, goal }: ChooseParams): boolean {
	if (!AI_AUTOMATION.focus({ state, colony }).has(goal)) return false
	return colony.queue.length > 0 || AI_AUTOMATION.proposeFor({ state, colony, goal }) !== undefined
}

function assign({ state, empire, goals }: AssignParams): void {
	const owned = state.colonies.filter((colony) => colony.empire === empire)
	const unserved = goals.find((goal) => !owned.some((colony) => serves({ state, colony, goal })))
	if (unserved === undefined) return
	const free = owned
		.filter((colony) => colony.queue.length === 0 && SECTOR_RECORDS.ofColony({ state, colony: colony.id })?.chosen === "")
		.sort((a, b) => COLONY.totalPops({ groups: b.groups }) - COLONY.totalPops({ groups: a.groups }) || a.id - b.id)
	for (const colony of free) {
		const designation = choose({ state, colony, goal: unserved })
		if (designation === undefined) continue
		const record = SECTOR_RECORDS.ofColony({ state, colony: colony.id })!
		record.chosen = designation
		record.designation = designation
		return
	}
}

export const AI_DESIGNATION = { assign }
