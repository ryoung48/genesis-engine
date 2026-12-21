import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { AI_BUDGET_CONDITIONS } from "@/model/starreach/ai/budget/conditions"
import type { Facts } from "@/model/starreach/ai/budget/conditions/types"
import type {
	AllocateParams,
	Allocation,
	ApplyParams,
	AvailableParams,
	BudgetCategory,
	CostParams,
	EmpireParams,
} from "@/model/starreach/ai/budget/types"
import { GROWTH } from "@/model/starreach/colonies/growth"
import { QUEUE } from "@/model/starreach/colonies/queue"
import { COMMANDS } from "@/model/starreach/commands"
import type { CommandResult } from "@/model/starreach/commands/types"
import type { EmpireStock } from "@/model/starreach/economy/types"
import { TABLES } from "@/model/starreach/tables"
import type { BudgetEntry } from "@/model/starreach/tables/types"
import { STATIONS } from "@/model/starreach/territory/stations"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const ENTRIES = TABLES.aiBudget().entries
const BY_RESOURCE = Map.groupBy(ENTRIES, (entry) => entry.resource)
const SPENDING = Map.groupBy(
	ENTRIES.filter((entry) => entry.type === "expenditure"),
	(entry) => `${entry.resource}|${entry.category}`,
)
const WATER_FILL_ROUNDS = 8

function fill({
	rows,
	amount,
	room,
	stocks,
}: {
	rows: Allocation[]
	amount: number
	room: (row: Allocation) => number
	stocks: Record<string, number>
}): number {
	let left = amount
	let open = rows.filter((row) => row.weight > 0 && room(row) > 0)
	for (
		let round = 0;
		round < WATER_FILL_ROUNDS && left > 1e-9 && open.length > 0;
		round++
	) {
		const total = open.reduce((sum, row) => sum + row.weight, 0)
		let given = 0
		for (const row of open) {
			const give = Math.min(room(row), (left * row.weight) / total)
			stocks[row.id] = (stocks[row.id] ?? 0) + give
			given += give
		}
		left -= given
		open = open.filter((row) => room(row) > 1e-9)
	}
	return left
}

function allocate({ income, held, stocks, allocations }: AllocateParams): void {
	const gap = (row: Allocation) =>
		Math.max(0, Math.min(row.min, held) - (stocks[row.id] ?? 0))
	const remaining = fill({
		rows: allocations.filter((row) => gap(row) > 0),
		amount: income,
		room: gap,
		stocks,
	})
	fill({
		rows: allocations,
		amount: remaining,
		room: (row) => Math.max(0, row.max - (stocks[row.id] ?? 0)),
		stocks,
	})
}

function reconcile({
	held,
	stocks,
	ids,
}: {
	held: number
	stocks: Record<string, number>
	ids: readonly string[]
}): void {
	let total = 0
	for (const id of ids) total += stocks[id] ?? 0
	if (total <= held || total <= 0) return
	const scale = held / total
	for (const id of ids) stocks[id] = (stocks[id] ?? 0) * scale
}

function active({
	facts,
	entry,
}: {
	facts: Facts
	entry: BudgetEntry
}): boolean {
	if (entry.requireUsableEdict && !facts.edictResources().has(entry.resource))
		return false
	return AI_BUDGET_CONDITIONS.holds({ facts, condition: entry.potential })
}

function allocation({
	facts,
	entry,
}: {
	facts: Facts
	entry: BudgetEntry
}): Allocation {
	return {
		id: entry.id,
		weight: Math.max(
			0,
			AI_BUDGET_CONDITIONS.value({ facts, value: entry.weight }),
		),
		min:
			entry.desiredMin === null
				? 0
				: Math.max(
						0,
						AI_BUDGET_CONDITIONS.value({ facts, value: entry.desiredMin }),
					),
		max:
			entry.desiredMax === null
				? Number.POSITIVE_INFINITY
				: Math.max(
						0,
						AI_BUDGET_CONDITIONS.value({ facts, value: entry.desiredMax }),
					),
	}
}

function drainUpkeep({
	stock,
	upkeep,
	spent,
}: {
	stock: EmpireStock
	upkeep: Allocation[]
	spent: number
}): number {
	const total = upkeep.reduce((sum, row) => sum + row.weight, 0)
	if (total <= 0 || spent <= 0) return Math.max(0, spent)
	let unpaid = spent
	for (const row of upkeep) {
		const balance = stock.budget[row.id] ?? 0
		const paid = Math.min(balance, (spent * row.weight) / total)
		stock.budget[row.id] = balance - paid
		unpaid -= paid
	}
	return unpaid
}

function divide({
	state,
	empire,
	resource,
	entries,
}: EmpireParams & { resource: string; entries: BudgetEntry[] }): void {
	const stock = state.stockpiles[empire]!
	const key = resource as keyof typeof stock.resources
	const facts = AI_BUDGET_CONDITIONS.facts({ state, empire })
	const live = entries.filter((entry) => active({ facts, entry }))
	const liveIds = new Set(live.map((entry) => entry.id))
	for (const entry of entries) {
		if (liveIds.has(entry.id)) continue
		const balance = stock.budget[entry.id] ?? 0
		if (
			balance > 0 &&
			entry.category === "planets" &&
			entry.type === "expenditure"
		) {
			const next = live.find(
				(row) => row.category === entry.category && row.type === entry.type,
			)
			if (next) stock.budget[next.id] = (stock.budget[next.id] ?? 0) + balance
		}
		delete stock.budget[entry.id]
	}
	const allocations = live.map((entry) => allocation({ facts, entry }))
	const upkeep = allocations.filter(
		(row) => live.find((entry) => entry.id === row.id)!.type === "upkeep",
	)
	const held = stock.resources[key]
	const unpaid = drainUpkeep({ stock, upkeep, spent: stock.spent[key] })
	const ids = live.map((entry) => entry.id)
	reconcile({
		held: Math.max(0, ids.reduce((sum, id) => sum + (stock.budget[id] ?? 0), 0) - unpaid),
		stocks: stock.budget,
		ids,
	})
	const income = stock.budgetStarted
		? Math.max(0, stock.net[key] + stock.spent[key])
		: held
	allocate({ income, held, stocks: stock.budget, allocations })
	reconcile({ held, stocks: stock.budget, ids })
}

function reserveDistrict({ state, empire }: EmpireParams): void {
	const home = state.colonies.find(
		(colony) =>
			colony.empire === empire &&
			state.worlds.bodies.homeEmpire[colony.body] === empire,
	)
	if (
		!home ||
		state.empireTypes[empire]?.origin !== "default" ||
		home.queue.some((item) => item.kind !== "blocker")
	)
		return
	const rules = TABLES.economy().constants[0]
	const opening = home.districts.city <= rules.startingCapital.districts.city!
	if (
		!opening &&
		(home.report.openJobs > rules.aiFreeJobsDistrictBuildCap ||
			!GROWTH.unemployedBraked({ colony: home }))
	)
		return
	const stock = state.stockpiles[empire]!
	const entries = BY_RESOURCE.get("minerals")!
	const target = entries.find(
		(row) =>
			row.category === "planets" &&
			row.type === "expenditure" &&
			row.id in stock.budget,
	)
	if (!target) return
	const cost = QUEUE.quote({
		state,
		command: {
			kind: "queue-district",
			district: "city",
			empire,
			colony: home.id,
		},
	})?.minerals
	if (!cost) return
	const amount = Math.min(
		stock.resources.minerals - (opening ? 0 : STATIONS.STATION_COST.amount),
		cost,
	)
	const current = stock.budget[target.id] ?? 0
	if (current >= amount) return
	const others = entries.filter((row) => row.id !== target.id)
	reconcile({
		held: stock.resources.minerals - amount,
		stocks: stock.budget,
		ids: others.map((row) => row.id),
	})
	stock.budget[target.id] = amount
}

function month({ state, empire }: EmpireParams): void {
	for (const [resource, entries] of BY_RESOURCE)
		divide({ state, empire, resource, entries })
	reserveDistrict({ state, empire })
	state.stockpiles[empire]!.budgetStarted = true
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.stockpiles.length; empire++) {
		if (ACTOR_ROSTER.runsAi({ state, empire })) month({ state, empire })
	}
}

function available({
	state,
	empire,
	category,
	resource,
}: AvailableParams): number {
	const entries = SPENDING.get(`${resource}|${category}`)
	const stock = state.stockpiles[empire]!
	if (entries === undefined || !stock.budgetStarted)
		return Number.POSITIVE_INFINITY
	let total = 0
	for (const entry of entries) total += stock.budget[entry.id] ?? 0
	return total
}

function affords({ state, empire, category, cost }: CostParams): boolean {
	for (const [resource, amount] of Object.entries(cost)) {
		if (amount > 0 && available({ state, empire, category, resource }) < amount)
			return false
	}
	return true
}

function draw({ state, empire, category, cost }: CostParams): void {
	const stock = state.stockpiles[empire]!
	for (const [resource, amount] of Object.entries(cost)) {
		let left = amount
		for (const entry of SPENDING.get(`${resource}|${category}`) ?? []) {
			const take = Math.min(left, stock.budget[entry.id] ?? 0)
			if (take <= 0) continue
			stock.budget[entry.id] = stock.budget[entry.id]! - take
			left -= take
		}
	}
}

function apply({ state, command, category }: ApplyParams): CommandResult {
	const stock = state.stockpiles[command.empire]!
	const before = { ...stock.resources }
	const result = COMMANDS.apply({ state, command })
	if (!result.accepted) return result
	const cost: Record<string, number> = {}
	for (const resource of Object.keys(before)) {
		const spent =
			before[resource as keyof typeof before] -
			stock.resources[resource as keyof typeof before]
		if (spent > 0) cost[resource] = spent
	}
	draw({ state, empire: command.empire, category, cost })
	return result
}

function categories(): readonly BudgetCategory[] {
	return [
		...new Set(ENTRIES.map((entry) => entry.category)),
	] as BudgetCategory[]
}

export const AI_BUDGET = {
	step,
	month,
	available,
	affords,
	draw,
	apply,
	allocate,
	categories,
}
