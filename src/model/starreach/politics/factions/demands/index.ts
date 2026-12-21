import { MATH } from "@/model/shared/math/core"
import { CONDITIONS } from "@/model/starreach/conditions"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ApprovalParams, HappinessBandParams } from "@/model/starreach/politics/factions/demands/types"
import { TABLES } from "@/model/starreach/tables"

const CONSTANTS = TABLES.factions().constants[0]

function demandSum({ row, context }: Pick<ApprovalParams, "row" | "context">): number {
	let total = 0
	for (const demand of row.demands) {
		if (!CONDITIONS.evaluate({ predicate: demand.potential, context })) continue
		total += CONDITIONS.evaluate({ predicate: demand.trigger, context }) ? demand.fulfilled : demand.unfulfilled
	}
	return total
}

function approval({ state, empire, row, context, suppressed }: ApprovalParams): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } }) as Record<string, number | undefined>
	const value =
		CONSTANTS.popFactionApprovalBase +
		demandSum({ row, context }) / CONSTANTS.demandScale +
		(mods["faction-approval"] ?? 0) +
		(suppressed ? CONSTANTS.suppressedApproval : 0)
	return MATH.clamp({ value, lo: 0, hi: 1 })
}

function happiness({ approval: value }: HappinessBandParams): number {
	if (value < CONSTANTS.popFactionApprovalVeryLow) return CONSTANTS.approvalVeryLowHappiness
	if (value < CONSTANTS.popFactionApprovalLow) return CONSTANTS.approvalLowHappiness
	if (value > CONSTANTS.popFactionApprovalVeryHigh) return CONSTANTS.approvalVeryHighHappiness
	if (value > CONSTANTS.popFactionApprovalHigh) return CONSTANTS.approvalHighHappiness
	return 0
}

export const FACTION_DEMANDS = { approval, happiness }
