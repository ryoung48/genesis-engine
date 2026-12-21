import { COLONY } from "@/model/starreach/colonies"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { STARBASE_DEFENSE } from "@/model/starreach/starbases/defense"
import { STARBASE_ORDERS } from "@/model/starreach/starbases/orders"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { RING_EFFECTS } from "@/model/starreach/starbases/rings/effects"
import { RING_RECORDS } from "@/model/starreach/starbases/rings/records"
import type { Colony } from "@/model/starreach/colonies/types"
import type { ColonyRingParams, RingParams, RingRef, TranslateParams } from "@/model/starreach/starbases/rings/types"
import type { StarbaseCommand, StarbaseRejection, StarbaseResult } from "@/model/starreach/starbases/types"
import { TABLES } from "@/model/starreach/tables"
import type { RingBuildingRow, RingLevelRow } from "@/model/starreach/tables/types"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const BUILDINGS = new Map<string, RingBuildingRow>(TABLES.rings().ringBuildings.map((row) => [row.id, row]))
const HABITATION = "ring-habitation"

function translate({ command, ring }: TranslateParams): StarbaseCommand {
	const { empire } = command
	const system = ring.system
	if (command.kind === "upgrade-ring") return { kind: "upgrade-starbase", empire, system }
	if (command.kind === "build-ring-module") return { kind: "build-starbase-module", empire, system, module: command.module }
	return { kind: "build-starbase-building", empire, system, building: command.building }
}

function hosted({ state, ring }: RingRef): Colony {
	return state.colonies.find((colony) => colony.body === ring.body)!
}

function capitalAllows({ state, ring }: RingRef): boolean {
	const next = STARBASE_CATALOG.ladder({ starbase: ring })[ring.level + 1] as RingLevelRow | undefined
	if (next === undefined) return true
	const hive = state.empireTypes[ring.empire]!.kind === "hive"
	const colony = hosted({ state, ring })
	if (next.minAscensionTier > 0 && colony.ascensionTier >= next.minAscensionTier) return true
	return colony.capitalTier >= (hive ? next.minCapitalTierHive : next.minCapitalTier)
}

function habitations({ ring }: Pick<RingRef, "ring">): number {
	return [...ring.modules, ...ring.queue.filter((order) => order.kind === "module").map((order) => order.target)].filter((id) => id === HABITATION).length
}

function planetRejection({ state, command, ring }: ColonyRingParams): StarbaseRejection | null {
	const colony = hosted({ state, ring })
	if (command.kind === "upgrade-ring") return capitalAllows({ state, ring }) ? null : "capital-too-low"
	if (command.kind === "build-ring-module") {
		const full = command.module === HABITATION && habitations({ ring }) > 0 && COLONY.freeSlots({ state, colony: colony.id }) < 1
		return full ? "no-slot" : null
	}
	const row = BUILDINGS.get(command.building)
	if (row === undefined) return null
	if (row.blockedByPlanetBuildings.some((id) => colony.buildings.some((built) => built.id === id))) return "planet-blocked"
	if (row.needsCapital && SECTOR_RECORDS.coreOf({ state, empire: ring.empire })?.capital !== colony.id) return "needs-capital"
	return null
}

function validate({ state, command }: RingParams): StarbaseResult {
	const { empire } = command
	if (state.stockpiles[empire] === undefined) return { accepted: false, reason: "invalid-empire" }
	const ring = RING_RECORDS.ofBody({ state, body: command.body })
	if (ring === undefined) return { accepted: false, reason: "unknown-starbase" }
	if (ring.empire !== empire) return { accepted: false, reason: "not-owner" }
	const rejected = planetRejection({ state, command, ring })
	if (rejected !== null) return { accepted: false, reason: rejected }
	const planned = STARBASE_ORDERS.plan({ state, command: translate({ command, ring }), starbase: ring })
	if (!planned.accepted) return planned
	if (ring.queue.length >= SHIPYARDS.QUEUE_LIMIT) return { accepted: false, reason: "queue-full" }
	if (!SHIPYARDS.affordable({ state, empire, cost: planned.cost })) return { accepted: false, reason: "unaffordable" }
	return { accepted: true }
}

function apply({ state, command }: RingParams): void {
	const ring = RING_RECORDS.ofBody({ state, body: command.body })!
	const planned = STARBASE_ORDERS.plan({ state, command: translate({ command, ring }), starbase: ring })
	if (planned.accepted) STARBASE_ORDERS.enqueue({ state, empire: command.empire, starbase: ring, planned })
}

function month({ state }: StepParams): void {
	RING_RECORDS.reconcile({ state })
	for (const ring of state.starbases.rings) {
		STARBASE_RECORDS.ensure({ state, system: ring.system, empire: ring.empire })
		RING_EFFECTS.refresh({ state, ring })
		STARBASE_DEFENSE.refresh({ state, starbase: ring })
	}
}

export const STARBASE_RINGS = { validate, apply, month, modifierSource: RING_EFFECTS.modifierSource }
