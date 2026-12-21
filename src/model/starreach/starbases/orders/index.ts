import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import { MEGASTRUCTURE_CITADELS } from "@/model/starreach/megastructures/citadels" // M47
import { MODIFIERS } from "@/model/starreach/modifiers"
import { SHROUD_AURAS } from "@/model/starreach/shroud/auras" // M46f
import type { ModifierSet } from "@/model/starreach/modifiers/types"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { STARBASE_DEFENSE } from "@/model/starreach/starbases/defense"
import { STARBASE_EFFECTS } from "@/model/starreach/starbases/effects"
import { STARBASE_INCOME } from "@/model/starreach/starbases/income"
import type {
	BuildingPlanParams,
	CompleteParams,
	SettleParams,
	StartLayout,
	EmpireRefParams,
	EnqueueParams, // M33
	LevelPlanParams,
	ModulePlanParams,
	Plan,
	PlanParams,
	PlatformPlanParams,
	QueuedParams,
	ScaledCostParams,
	ScaledDaysParams,
	YardParams,
} from "@/model/starreach/starbases/orders/types"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { RING_EFFECTS } from "@/model/starreach/starbases/rings/effects" // M33
import { STARBASE_REQUIREMENTS } from "@/model/starreach/starbases/requirements"
import type { DayParams, StarbaseParams, StarbaseResult } from "@/model/starreach/starbases/types"

const MIN_SPEED = 0.1
const HOME_LEVEL = "starport"
const HOME_MODULES: readonly string[] = ["shipyard", "solar-panel-network"] // every regular empire's home starbase in the 4.6.2 observer save of 2202
const HOME_BUILDINGS: readonly string[] = ["crew-quarters"]

function queued({ starbase, kind }: QueuedParams): number {
	return starbase.queue.filter((order) => order.kind === kind).length
}

function scaledCost({ cost, mult }: ScaledCostParams): Record<string, number> {
	const factor = Math.max(0, 1 + mult)
	return Object.fromEntries(Object.entries(cost).map(([resource, amount]) => [resource, amount * factor]))
}

function scaledDays({ days, speed }: ScaledDaysParams): number {
	return Math.ceil(days / Math.max(MIN_SPEED, 1 + speed))
}

function empireMods({ state, empire }: EmpireRefParams): ModifierSet {
	return MODIFIERS.of({ state, scope: { kind: "empire", empire } })
}

function planLevel({ state, command, starbase }: LevelPlanParams): Plan {
	if (starbase.level >= STARBASE_CATALOG.maxRankOf({ starbase })) return { accepted: false, reason: "max-level" }
	if (queued({ starbase, kind: "level" }) > 0) return { accepted: false, reason: "upgrade-queued" }
	const next = STARBASE_CATALOG.ladder({ starbase })[starbase.level + 1]!
	if (!PREREQUISITES.met({ state, empire: command.empire, techs: next.prerequisites })) {
		return { accepted: false, reason: "missing-tech" }
	}
	const mods = empireMods({ state, empire: command.empire })
	return {
		accepted: true,
		kind: "level",
		target: next.id,
		days: scaledDays({ days: next.buildDays, speed: mods["starbase-upgrade-speed"] ?? 0 }),
		cost: scaledCost({ cost: next.cost, mult: mods["starbase-upgrade-cost"] ?? 0 }),
	}
}

function planModule({ state, command, starbase }: ModulePlanParams): Plan {
	const row = STARBASE_CATALOG.module({ id: command.module })
	if (row === undefined) return { accepted: false, reason: "unknown-item" }
	if (!PREREQUISITES.met({ state, empire: command.empire, techs: row.prerequisites })) {
		return { accepted: false, reason: "missing-tech" }
	}
	const rejected = STARBASE_REQUIREMENTS.module({ state, starbase, row })
	if (rejected !== null) return { accepted: false, reason: rejected }
	const slots = STARBASE_CATALOG.levelOf({ starbase }).moduleSlots
	if (starbase.modules.length + queued({ starbase, kind: "module" }) >= slots) return { accepted: false, reason: "no-slot" }
	return {
		accepted: true,
		kind: "module",
		target: row.id,
		days: scaledDays({ days: row.buildDays, speed: empireMods({ state, empire: command.empire })["starbase-module-speed"] ?? 0 }),
		cost: scaledCost({ cost: row.cost, mult: empireMods({ state, empire: command.empire })["starbase-module-cost"] ?? 0 }),
	}
}

function planBuilding({ state, command, starbase }: BuildingPlanParams): Plan {
	const row = STARBASE_CATALOG.building({ id: command.building })
	if (row === undefined) return { accepted: false, reason: "unknown-item" }
	if (!PREREQUISITES.met({ state, empire: command.empire, techs: row.prerequisites })) {
		return { accepted: false, reason: "missing-tech" }
	}
	if (starbase.level < STARBASE_CATALOG.rankOf({ id: row.requiresLevel })) return { accepted: false, reason: "level-too-low" }
	if (!row.requiresModules.every((id) => starbase.modules.includes(id))) return { accepted: false, reason: "missing-requirement" }
	const rejected = STARBASE_REQUIREMENTS.building({ state, starbase, row })
	if (rejected !== null) return { accepted: false, reason: rejected }
	const pending = starbase.queue.some((order) => order.kind === "building" && order.target === row.id)
	if (pending || starbase.buildings.includes(row.id)) return { accepted: false, reason: "duplicate" }
	const slots = STARBASE_CATALOG.levelOf({ starbase }).buildingSlots
	if (starbase.buildings.length + queued({ starbase, kind: "building" }) >= slots) return { accepted: false, reason: "no-slot" }
	return {
		accepted: true,
		kind: "building",
		target: row.id,
		days: scaledDays({ days: row.buildDays, speed: empireMods({ state, empire: command.empire })["starbase-building-speed"] ?? 0 }),
		cost: scaledCost({ cost: row.cost, mult: empireMods({ state, empire: command.empire })["starbase-building-cost"] ?? 0 }),
	}
}

function planPlatform({ state, command, starbase }: PlatformPlanParams): Plan {
	const { empire } = command
	if (!PREREQUISITES.met({ state, empire, techs: STARBASE_CATALOG.PLATFORM.prerequisites })) return { accepted: false, reason: "missing-tech" }
	const design = SHIPS.currentDesign({ state, empire, kind: "corvette" })
	if (design < 0) return { accepted: false, reason: "not-buildable" }
	const citadel = STARBASE_CATALOG.isRing(starbase) ? 0 : MEGASTRUCTURE_CITADELS.platformCapacity({ state, system: starbase.system, empire }) // M47
	if (starbase.platforms + queued({ starbase, kind: "platform" }) >= STARBASE_CATALOG.platformCapacity({ starbase }) + citadel) {
		return { accepted: false, reason: "platform-capacity" }
	}
	const spec = SHIPS.spec({ state, empire, kind: "corvette", design })
	return { accepted: true, kind: "platform", target: STARBASE_CATALOG.PLATFORM.id, days: STARBASE_CATALOG.PLATFORM.buildDays, cost: spec.cost }
}

function plan({ state, command, starbase }: PlanParams): Plan {
	switch (command.kind) {
		case "upgrade-starbase":
			return planLevel({ state, command, starbase })
		case "build-starbase-module":
			return planModule({ state, command, starbase })
		case "build-starbase-building":
			return planBuilding({ state, command, starbase })
		case "build-platform":
			return planPlatform({ state, command, starbase })
	}
}

function validate({ state, command }: StarbaseParams): StarbaseResult {
	const { empire, system } = command
	if (state.stockpiles[empire] === undefined) return { accepted: false, reason: "invalid-empire" }
	const outpost = STARBASE_RECORDS.outpostAt({ state, system })
	if (outpost === undefined) return { accepted: false, reason: "unknown-starbase" }
	if (outpost.empire !== empire) return { accepted: false, reason: "not-owner" }
	const starbase = STARBASE_RECORDS.read({ state, system, empire })
	const planned = plan({ state, command, starbase })
	if (!planned.accepted) return planned
	if (starbase.queue.length >= SHIPYARDS.QUEUE_LIMIT) return { accepted: false, reason: "queue-full" }
	if (!SHIPYARDS.affordable({ state, empire, cost: planned.cost })) return { accepted: false, reason: "unaffordable" }
	return { accepted: true }
}

function enqueue({ state, empire, starbase, planned }: EnqueueParams): void { // M33 shared with rings
	SHIPYARDS.charge({ state, empire, cost: planned.cost })
	starbase.queue.push({ kind: planned.kind, target: planned.target, remaining: planned.days })
}

function apply({ state, command }: StarbaseParams): void {
	const { empire, system } = command
	const starbase = STARBASE_RECORDS.ensure({ state, system, empire })
	const planned = plan({ state, command, starbase })
	if (!planned.accepted) return
	enqueue({ state, empire, starbase, planned })
}

function ensureYard({ state, starbase }: YardParams): void {
	const { empire, system } = starbase
	if (state.fleets.yards.some((yard) => yard.empire === empire && yard.system === system)) return
	state.fleets.yards.push({ empire, system, orders: [], alloysSpent: 0 })
}

function settle({ state, starbase, before }: SettleParams): void {
	const outpost = STARBASE_RECORDS.outpostAt({ state, system: starbase.system })
	if (outpost !== undefined) {
		STARBASE_DEFENSE.grow({ outpost, before, after: STARBASE_DEFENSE.maxLayers({ starbase }) })
		STARBASE_DEFENSE.refresh({ state, starbase })
	}
	STARBASE_EFFECTS.derive({ state, starbase })
	if (starbase.modules.some((id) => STARBASE_CATALOG.module({ id })!.shipyardCapacity > 0)) ensureYard({ state, starbase })
	if (STARBASE_CATALOG.isRing(starbase)) RING_EFFECTS.refresh({ state, ring: starbase }) // M33
	STARBASE_INCOME.refresh({ state, empire: starbase.empire })
}

function complete({ state, starbase, order }: CompleteParams): void {
	const before = STARBASE_DEFENSE.maxLayers({ starbase })
	if (order.kind === "level") starbase.level += 1
	else if (order.kind === "module") starbase.modules.push(order.target)
	else if (order.kind === "building") {
		starbase.buildings.push(order.target)
		SHROUD_AURAS.emitterBuilt({ state, system: starbase.system, owner: starbase.empire, building: order.target }) // M46f
	}
	else starbase.platforms += 1
	settle({ state, starbase, before })
}

function startLayout({ state, empire }: EmpireRefParams): StartLayout {
	const layout: StartLayout = { level: HOME_LEVEL, modules: [...HOME_MODULES], buildings: [...HOME_BUILDINGS] }
	for (const row of STARBASE_CATALOG.STARTS) {
		if (!STARBASE_EFFECTS.holds({ state, empire, predicate: row.when })) continue
		if (row.level !== "") layout.level = row.level
		for (const item of row.modules) layout.modules[item.slot - 1] = item.id
		for (const item of row.buildings) layout.buildings[item.slot - 1] = item.id
	}
	return layout
}

function seed({ state }: DayParams): void {
	state.galaxy.homes.forEach((system, empire) => {
		const starbase = STARBASE_RECORDS.ensure({ state, system, empire })
		const before = STARBASE_DEFENSE.maxLayers({ starbase })
		const layout = startLayout({ state, empire })
		starbase.level = STARBASE_CATALOG.rankOf({ id: layout.level })
		starbase.modules = layout.modules
		starbase.buildings = layout.buildings
		settle({ state, starbase, before })
	})
}

function advance({ state }: DayParams): void {
	for (const starbase of [...state.starbases.bases, ...state.starbases.rings]) { // M33 rings share the queue
		const order = starbase.queue[0]
		if (order === undefined) continue
		order.remaining -= 1
		if (order.remaining > 0) continue
		starbase.queue.shift()
		complete({ state, starbase, order })
	}
}

export const STARBASE_ORDERS = { validate, apply, seed, advance, plan, enqueue }
