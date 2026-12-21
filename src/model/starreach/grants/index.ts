import type { ResourceId } from "@/model/starreach/economy/types"
import type { ApplyGrantsParams, IncomeAmountParams } from "@/model/starreach/grants/types"
import { TABLES } from "@/model/starreach/tables"

const INCOME_FLOOR = TABLES.eventRules().constants[0].incomeFloor

function incomeAmount({ net, grant }: IncomeAmountParams): number {
	return Math.min(grant.max, Math.max(grant.min, grant.mult * Math.max(INCOME_FLOOR, net)))
}

function apply({ state, empire, income, flat }: ApplyGrantsParams): void {
	const stock = state.stockpiles[empire]!
	for (const grant of income) stock.resources[grant.resource as ResourceId] += incomeAmount({ net: stock.net[grant.resource as ResourceId], grant })
	for (const grant of flat) stock.resources[grant.resource as ResourceId] += grant.amount
}

export const GRANTS = { incomeAmount, apply }
