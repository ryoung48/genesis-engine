import { BLOCKERS } from "@/model/starreach/colonies/blockers"
import type { ClearBlockerCommand } from "@/model/starreach/colonies/blockers/types"
import { BUILDINGS } from "@/model/starreach/colonies/buildings"
import { COLONY } from "@/model/starreach/colonies"
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import type {
	CompleteParams,
	CountParams,
	Plan,
	AffordParams,
	CheckBuildingParams,
	PlanParams,
	PlanResult,
	PricedParams,
	PricedResult,
	QueueDistrictCommand,
	QueueParams,
	QueueResult,
	QueueZoneCommand,
	ScaledDaysParams,
	QueueBuildingCommand,
	UpgradeBuildingCommand,
} from "@/model/starreach/colonies/queue/types"
import type { Colony, QueueItem } from "@/model/starreach/colonies/types"
import { ZONES } from "@/model/starreach/colonies/zones"
import type { ResourceStock } from "@/model/starreach/economy/types"
import { SHROUD_OBJECTIVES } from "@/model/starreach/shroud/objectives"
import { TABLES } from "@/model/starreach/tables"
import type { EconomyDistrict } from "@/model/starreach/tables/types"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const ECONOMY = TABLES.economy()
const CONSTANTS = ECONOMY.constants[0]
const DISTRICT_ROWS = new Map<string, EconomyDistrict>(ECONOMY.districts.map((district) => [district.id, district]))

function scaledDays({ days, speed }: ScaledDaysParams): number {
	const step = CONSTANTS.queueDaysPerMonth
	return Math.max(step, Math.ceil(days / speed / step) * step)
}

function priced({ state, colony, cost, days, costKey, speedKey }: PricedParams): PricedResult {
	const mods = COLONY.modifiers({ state, colony: colony.id }) as Record<string, number | undefined>
	const habitat = costKey === "district-cost" && state.worlds.bodies.classId[colony.body] === COLONY.HABITAT_CLASS
	const costMult = Math.max(0, 1 + (mods[costKey] ?? 0) + (habitat ? mods["habitat-district-cost"] ?? 0 : 0))
	const speed = Math.max(0.1, 1 + (mods[speedKey] ?? 0))
	const scaled: Record<string, number> = {}
	for (const [resource, amount] of Object.entries(cost)) scaled[resource] = amount * costMult
	return { cost: scaled, days: scaledDays({ days, speed }) }
}

function queued({ colony, kind, target }: CountParams): number {
	return colony.queue.filter((item) => item.kind === kind && item.target === target).length
}

function planDistrict({ state, colony, command }: PlanParams & { command: QueueDistrictCommand }): PlanResult {
	if (!DISTRICT_ROWS.has(command.district)) return { reason: "unknown-row" }
	const row = COLONY.districtRow({ state, colony: colony.id, district: command.district })
	if (!PREREQUISITES.met({ state, empire: colony.empire, techs: row.prerequisites })) return { reason: "missing-tech" }
	const used = colony.districts[command.district] + queued({ colony, kind: "district", target: command.district })
	if (used >= COLONY.districtLimit({ state, colony: colony.id, district: command.district })) return { reason: "district-cap" }
	if (COLONY.freeSlots({ state, colony: colony.id }) <= 0) return { reason: "district-cap" }
	const { cost, days } = priced({ state, colony, cost: row.cost, days: row.buildDays, costKey: "district-cost", speedKey: "district-speed" })
	return { plan: { kind: "district", target: command.district, slot: "none", replaces: "", cost, days } }
}

function planZone({ state, colony, command }: PlanParams & { command: QueueZoneCommand }): PlanResult {
	const row = ZONES.row(command.zone)
	if (!row) return { reason: "unknown-row" }
	if (!ZONES.slotOpen({ state, colony, slot: command.slot })) return { reason: "slot-locked" }
	if (!ZONES.fits({ slot: command.slot, zone: command.zone })) return { reason: "zone-mismatch" }
	const placed = Object.values(colony.zones).includes(command.zone)
	if (placed || queued({ colony, kind: "zone", target: command.zone }) > 0) return { reason: "zone-duplicate" }
	const { cost, days } = priced({ state, colony, cost: row.cost, days: row.buildDays, costKey: "building-cost", speedKey: "building-speed" })
	return { plan: { kind: "zone", target: command.zone, slot: command.slot, replaces: "", cost, days } }
}

function checkBuilding({ state, colony, building }: CheckBuildingParams): QueueResult {
	const row = BUILDINGS.row(building)
	if (!row) return { accepted: false, reason: "unknown-row" }
	if (!PREREQUISITES.met({ state, empire: colony.empire, techs: row.prerequisites })) return { accepted: false, reason: "missing-tech" }
	const owned = colony.buildings.filter((entry) => entry.id === building).length
	if (row.planetLimit > 0 && owned + queued({ colony, kind: "building", target: building }) >= row.planetLimit) {
		return { accepted: false, reason: "planet-limit" }
	}
	if (row.empireLimit > 0) {
		const empireOwned = state.colonies
			.filter((entry) => entry.empire === colony.empire)
			.reduce((sum, entry) => sum + entry.buildings.filter((built) => built.id === building).length + queued({ colony: entry, kind: "building", target: building }), 0)
		if (empireOwned >= row.empireLimit) return { accepted: false, reason: "empire-limit" }
	}
	return { accepted: true }
}

function planBuilding({ state, colony, command }: PlanParams & { command: QueueBuildingCommand }): PlanResult {
	const zone = colony.zones[command.slot]
	if (!zone) return { reason: "no-zone" }
	if (!BUILDINGS.allowed({ zone, building: command.building })) return { reason: "building-mismatch" }
	if (BUILDINGS.upgradeOnly(command.building)) return { reason: "upgrade-only" }
	const checked = checkBuilding({ state, colony, building: command.building })
	if (checked.accepted === false) return { reason: checked.reason }
	const slotUse =
		colony.buildings.filter((building) => building.slot === command.slot).length +
		colony.queue.filter((entry) => entry.kind === "building" && entry.slot === command.slot).length
	if (slotUse >= ZONES.row(zone)!.maxBuildings) return { reason: "building-slots-full" }
	const row = BUILDINGS.row(command.building)!
	const { cost, days } = priced({ state, colony, cost: row.cost, days: row.buildDays, costKey: "building-cost", speedKey: "building-speed" })
	return { plan: { kind: "building", target: command.building, slot: command.slot, replaces: "", cost, days } }
}

function planUpgrade({ state, colony, command }: PlanParams & { command: UpgradeBuildingCommand }): PlanResult {
	const old = colony.buildings.find((entry) => entry.slot === command.slot && BUILDINGS.upgrades({ from: entry.id, to: command.building }))
	if (!old) return { reason: "no-upgrade" }
	if (colony.queue.some((item) => item.replaces === old.id && item.slot === command.slot)) return { reason: "already-queued" }
	const checked = checkBuilding({ state, colony, building: command.building })
	if (checked.accepted === false) return { reason: checked.reason }
	const row = BUILDINGS.row(command.building)!
	const { cost, days } = priced({ state, colony, cost: row.cost, days: row.buildDays, costKey: "building-cost", speedKey: "building-speed" })
	return { plan: { kind: "upgrade", target: command.building, slot: command.slot, replaces: old.id, cost, days } }
}

function planCapital({ state, colony }: PlanParams): PlanResult {
	const next = colony.capitalTier + 1
	if (next >= ECONOMY.capitalTiers.length) return { reason: "capital-max" }
	if (colony.queue.some((item) => item.kind === "capital")) return { reason: "already-queued" }
	const row = COLONY.tierRow(next)
	if (!PREREQUISITES.met({ state, empire: colony.empire, techs: row.prerequisites })) return { reason: "missing-tech" }
	if (COLONY.totalPops({ groups: colony.groups }) < row.promotionPops) return { reason: "capital-pops" }
	const { cost, days } = priced({ state, colony, cost: row.cost, days: row.buildDays, costKey: "building-cost", speedKey: "building-speed" })
	return { plan: { kind: "capital", target: row.id, slot: "none", replaces: "", cost, days } }
}

function planBlocker({ state, colony, command }: PlanParams & { command: ClearBlockerCommand }): PlanResult {
	const id = state.worlds.deposits.blockers[colony.body]?.[command.blockerIndex]
	const row = id === undefined ? undefined : BLOCKERS.row(id)
	if (!row) return { reason: "no-blocker" }
	if (BLOCKERS.blocked({ buildings: colony.buildings, blocker: row.id })) return { reason: "not-clearable" }
	if (queued({ colony, kind: "blocker", target: row.id }) > 0) return { reason: "already-queued" }
	if (!PREREQUISITES.met({ state, empire: colony.empire, techs: row.prerequisites })) return { reason: "missing-tech" }
	const speed = Math.max(0.1, 1 + (COLONY.modifiers({ state, colony: colony.id })["blocker-speed"] ?? 0))
	return { plan: { kind: "blocker", target: row.id, slot: "none", replaces: "", cost: row.clearCost, days: scaledDays({ days: row.clearDays, speed }) } }
}

function plan({ state, colony, command }: PlanParams): PlanResult {
	switch (command.kind) {
		case "queue-district":
			return planDistrict({ state, colony, command })
		case "queue-zone":
			return planZone({ state, colony, command })
		case "queue-building":
			return planBuilding({ state, colony, command })
		case "upgrade-building":
			return planUpgrade({ state, colony, command })
		case "upgrade-capital":
			return planCapital({ state, colony, command })
		case "clear-blocker":
			return planBlocker({ state, colony, command })
	}
}

function affordable({ resources, cost }: AffordParams): boolean {
	return Object.entries(cost).every(([resource, amount]) => resources[resource as keyof ResourceStock] >= amount)
}

function planned({ state, command }: QueueParams): { colony: Colony; result: PlanResult } | { reason: "unknown-colony" | "not-owner" | "under-colonization" } {
	const colony = state.colonies[command.colony]
	if (!colony) return { reason: "unknown-colony" }
	if (colony.empire !== command.empire) return { reason: "not-owner" }
	if (COLONY.developing({ colony })) return { reason: "under-colonization" }
	return { colony, result: plan({ state, colony, command }) }
}

function validate(params: QueueParams): QueueResult {
	const checked = planned(params)
	if ("reason" in checked) return { accepted: false, reason: checked.reason }
	if ("reason" in checked.result) return { accepted: false, reason: checked.result.reason }
	if (!affordable({ resources: params.state.stockpiles[checked.colony.empire]!.resources, cost: checked.result.plan.cost })) {
		return { accepted: false, reason: "unaffordable" }
	}
	return { accepted: true }
}

function quote(params: QueueParams): Record<string, number> | undefined {
	const checked = planned(params)
	if ("reason" in checked || "reason" in checked.result) return undefined
	return checked.result.plan.cost
}

function apply(params: QueueParams): void {
	const checked = planned(params)
	if ("reason" in checked || "reason" in checked.result) return
	const { colony, result } = checked
	const resources = params.state.stockpiles[colony.empire]!.resources
	for (const [resource, amount] of Object.entries(result.plan.cost)) resources[resource as keyof ResourceStock] -= amount
	colony.queue.push(toItem(result.plan))
}

function toItem({ kind, target, slot, replaces, days }: Plan): QueueItem {
	return { kind, target, slot, replaces, remaining: days }
}

function complete({ state, colony, item: done }: CompleteParams): void {
	if (done.kind === "blocker") BLOCKERS.remove({ state, body: colony.body, blocker: done.target })
	else if (done.kind === "district") {
		colony.districts[done.target as keyof Colony["districts"]] += 1
		SHROUD_OBJECTIVES.count({ state, empire: colony.empire, objective: "construct-district", amount: 1 })
	}
	else if (done.kind === "capital") colony.capitalTier += 1
	else if (done.kind === "zone" && done.slot !== "none") {
		colony.zones[done.slot] = done.target
		colony.buildings = colony.buildings.filter((building) => building.slot !== done.slot)
	} else if (done.kind === "building" && done.slot !== "none") {
		colony.buildings.push({ slot: done.slot, id: done.target })
		SHROUD_OBJECTIVES.count({ state, empire: colony.empire, objective: "build-building", amount: 1 })
	}
	else if (done.kind === "upgrade" && done.slot !== "none") {
		const index = colony.buildings.findIndex((building) => building.slot === done.slot && building.id === done.replaces)
		if (index >= 0) colony.buildings[index] = { slot: done.slot, id: done.target }
		else colony.buildings.push({ slot: done.slot, id: done.target })
	}
}

function advance({ state }: StepParams): void {
	const step = CONSTANTS.queueDaysPerMonth
	for (const colony of state.colonies) {
		if (state.stockpiles[colony.empire]!.deficits.minerals) continue
		const head = colony.queue[0]
		if (!head) continue
		head.remaining -= step
		if (head.remaining <= 0) {
			colony.queue.shift()
			complete({ state, colony, item: head })
		}
	}
}

export const QUEUE = { validate, quote, apply, advance }
