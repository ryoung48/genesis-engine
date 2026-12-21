import { NAMES } from "@/model/starreach/names"
import { COLONY } from "@/model/starreach/colonies"
import { ECONOMY } from "@/model/starreach/economy"
import type { IncomeParams, JobOutputParams } from "@/model/starreach/economy/explain/types"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import { MEGASTRUCTURES } from "@/model/starreach/megastructures"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ExplainLine, ModifierKey } from "@/model/starreach/modifiers/types"
import { POLICIES } from "@/model/starreach/politics/policies"
import { ROSTER } from "@/model/starreach/armies/roster"
import { TRADE } from "@/model/starreach/trade"
import { GESTALT } from "@/model/starreach/empire-types/gestalt"

function colonyLabel({ state, colony }: Pick<JobOutputParams, "state" | "colony">): string {
	return `${NAMES.body({ state, body: colony.body })} (${state.worlds.bodies.classId[colony.body]})`
}

function empireTerms({ state, empire, resource, colonyTrade }: IncomeParams & { colonyTrade: number }): ExplainLine[] {
	const stock = state.stockpiles[empire]!
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } }) as Record<string, number | undefined>
	const lines: ExplainLine[] = []
	const base = ECONOMY.countryBase({ state, empire })[resource]
	if (base !== undefined) lines.push({ source: "Empire base", kind: "base", value: base })
	if (resource === "influence") lines.push({ source: "Empire modifiers", kind: "term", value: mods["influence-income"] ?? 0 })
	const produced = ECONOMY.producedTrade({ stock, colonyTrade })
	const converted = TRADE.split({ conversions: POLICIES.conversions({ state, empire }), produced })[resource]
	if (converted !== undefined) lines.push({ source: "Trade conversion", kind: "term", value: converted })
	const megastructures = MEGASTRUCTURES.income({ state, empire })
	lines.push(...ECONOMY.balanceTerms({ stock, resource, megastructures, armyCost: ROSTER.costMult({ state, empire }) }))
	if (resource === "energy") lines.push({ source: "Outposts", kind: "term", value: -stock.outposts * ECONOMY.CONSTANTS.outpostUpkeepEnergy })
	return lines
}

function income({ state, empire, resource }: IncomeParams): ExplainLine[] {
	return MODIFIERS.frozen(() => {
		const kind = state.empireTypes[empire]!.kind
		const lines: ExplainLine[] = []
		let colonyTrade = 0
		for (const colony of state.colonies) {
			if (colony.empire !== empire || colony.occupier !== COLONY.NO_OCCUPIER) continue
			const flows = RESOURCE_STOCK.zero()
			ECONOMY.colonyFlows({ state, colony, flows, kind })
			colonyTrade += flows.trade
			if (resource !== "trade") lines.push({ source: colonyLabel({ state, colony }), kind: "term", value: flows[resource] })
		}
		lines.push(...empireTerms({ state, empire, resource, colonyTrade }))
		return MODIFIERS.catchUp({ lines, total: state.stockpiles[empire]!.net[resource] }).filter((line) => line.value !== 0)
	})
}

function jobOutput({ state, colony, group, job }: JobOutputParams): ExplainLine[] {
	const empire = colony.empire
	const row = ECONOMY.JOBS.get(job)
	if (row === undefined) return []
	const produces = Object.entries(GESTALT.jobTerms({ kind: state.empireTypes[empire]!.kind, row }).produces)[0]
	if (produces === undefined) return []
	const [resource, amount] = produces
	const factors = ECONOMY.outputKeys({ job, resource }).flatMap((key: ModifierKey) => COLONY.explainGroup({ state, colony, group, key }))
	return MODIFIERS.scale({ lines: [{ source: "Base output", kind: "base", value: amount }], factors })
}

export const ECONOMY_EXPLAIN = { income, jobOutput }
