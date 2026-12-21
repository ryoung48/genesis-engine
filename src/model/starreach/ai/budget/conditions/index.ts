import { AI_COLONY_TARGET } from "@/model/starreach/ai/expansion/colony"
import { AI_CLAIM_TARGETS } from "@/model/starreach/ai/claims/targets"
import type { ArkshipHoldsParams, BaseFact, CompareParams, Facts, FactsParams, HoldsParams, PlanetScope, Scope, ScopedParams, ValueParams } from "@/model/starreach/ai/budget/conditions/types"
import { COLONY } from "@/model/starreach/colonies"
import { CONDITIONS } from "@/model/starreach/conditions"
import { EDICTS } from "@/model/starreach/politics/edicts"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { THREAT } from "@/model/starreach/diplomacy/threat"
import { NOMAD_LEVELS } from "@/model/starreach/nomads/levels"
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { MEGASTRUCTURES } from "@/model/starreach/megastructures"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { COLONY_CONTEXT } from "@/model/starreach/sectors/context"
import { NAVAL } from "@/model/starreach/starbases/naval"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { STARBASE_RINGS } from "@/model/starreach/starbases/rings"
import { RING_RECORDS } from "@/model/starreach/starbases/rings/records"
import { STARBASES } from "@/model/starreach/starbases"
import type { Ring } from "@/model/starreach/starbases/rings/types"
import type { Starbase } from "@/model/starreach/starbases/types"
import { TABLES } from "@/model/starreach/tables"
import { CLAIMS } from "@/model/starreach/claims"
import { OUTPOSTS } from "@/model/starreach/territory/outposts"
import { STATIONS } from "@/model/starreach/territory/stations"
import { WAR_RECORDS } from "@/model/starreach/war/records"
import { TRADITIONS } from "@/model/starreach/politics/traditions"
import type { BudgetCondition } from "@/model/starreach/tables/types"

const SIZE_IDS: Record<string, string> = {
	starbase_outpost: "outpost",
	starbase_starport: "starport",
	starbase_starhold: "starhold",
	starbase_starfortress: "star-fortress",
	starbase_citadel: "citadel",
	orbital_ring_tier_1: "ring-tier-1",
	orbital_ring_tier_2: "ring-tier-2",
	orbital_ring_tier_3: "ring-tier-3",
}
const ARTIFICIAL_CLASSES = new Set(["habitat", "ecumenopolis", "machine", "hive", "ark", "ring-seam", "ring-seam-damaged", "ring-segment", "ring-shattered-habitable", "ring-tech", "ring-tech-damaged"])
const BASE_SCOPE_RANKS = new Map(["outpost", "starport", "starhold", "star-fortress", "citadel"].map((id, rank) => [id, rank]))
const RING_RANKS = new Map(["ring-tier-1", "ring-tier-2", "ring-tier-3"].map((id, rank) => [id, rank]))
const MIN_RANK_ID = (value: string): string => SIZE_IDS[value] ?? ""

function memo<T>(make: () => T): () => T {
	let made = false
	let value: T
	return () => {
		if (!made) {
			value = make()
			made = true
		}
		return value
	}
}

function compare({ left, cmp, right }: CompareParams): boolean {
	switch (cmp) {
		case "=":
			return left === right
		case "<":
			return left < right
		case ">":
			return left > right
		case "<=":
			return left <= right
		case ">=":
			return left >= right
		default:
			return left !== right
	}
}

function canUpgrade({ state, base }: { state: FactsParams["state"]; base: Starbase }): boolean {
	const ring = RING_RECORDS.ofEmpire({ state, empire: base.empire }).find((entry) => entry === base)
	const result = ring === undefined ? STARBASES.validate({ state, command: { kind: "upgrade-starbase", empire: base.empire, system: base.system } }) : STARBASE_RINGS.validate({ state, command: { kind: "upgrade-ring", empire: base.empire, body: ring.body } })
	return result.accepted || ("reason" in result && result.reason === "unaffordable")
}

function arkshipHolds({ state, arkship, condition }: ArkshipHoldsParams): boolean {
	switch (condition.op) {
		case "const":
			return condition.value
		case "and":
			return condition.args.every((arg) => arkshipHolds({ state, arkship, condition: arg }))
		case "or":
			return condition.args.some((arg) => arkshipHolds({ state, arkship, condition: arg }))
		case "not":
			return !arkshipHolds({ state, arkship, condition: condition.arg })
		case "base-arkship":
			return true
		case "base-upgradable": {
			const next = NOMAD_LEVELS.next({ level: arkship.level })
			return next !== undefined && arkship.order === null && PREREQUISITES.met({ state, empire: arkship.empire, techs: next.prerequisites })
		}
		case "base-spinal-free":
			return arkship.spinal === "" && NOMAD_LEVELS.of({ level: arkship.level }).spinalSlots > 0
		default:
			return false
	}
}

function baseFacts({ state, empire }: FactsParams): BaseFact[] {
	const primary: BaseFact[] = state.territory.outposts
		.filter((outpost) => outpost.empire === empire)
		.map((outpost) => {
			const starbase = STARBASE_RECORDS.read({ state, system: outpost.system, empire })
			return { starbase, ring: false, upgradable: canUpgrade({ state, base: starbase }) }
		})
	const rings: BaseFact[] = RING_RECORDS.ofEmpire({ state, empire }).map((starbase) => ({ starbase, ring: true, upgradable: canUpgrade({ state, base: starbase }) }))
	return [...primary, ...rings]
}

function ownedBodies({ state, empire }: FactsParams): number[] {
	const { bodies } = state.worlds
	const found: number[] = []
	for (let body = 0; body < bodies.count; body++) {
		if (state.galaxy.systemOwner[bodies.system[body]!] === empire) found.push(body)
	}
	return found
}

function edictResources({ state, empire }: FactsParams): Set<string> {
	const active = new Set(state.edicts[empire]!.active)
	const rows = [...TABLES.edicts().edicts.filter((row) => active.has(row.id)), ...EDICTS.enactable({ state, empire })]
	const found = new Set<string>()
	for (const row of rows) {
		for (const resource of Object.keys(row.cost)) found.add(resource)
		for (const resource of Object.keys(row.upkeep)) found.add(resource)
	}
	return found
}

function facts({ state, empire }: FactsParams): Facts {
	return {
		state,
		empire,
		context: memo(() => COLONY_CONTEXT.empireOf({ state, empire })),
		naval: memo(() => {
			const cap = NAVAL.cap({ state, empire })
			return cap > 0 ? NAVAL.used({ state, empire }) / cap : 0
		}),
		starbases: memo(() => {
			const cap = STARBASE_RECORDS.capacity({ state, empire })
			return cap > 0 ? STARBASE_RECORDS.aboveOutpost({ state, empire }) / cap : 0
		}),
		colonies: memo(() => state.colonies.filter((colony) => colony.empire === empire).length),
		plans: memo(() => AI_COLONY_TARGET.plans({ state, empire })),
		frontier: memo(() => OUTPOSTS.frontier({ state, empire }).length > 0),
		exploitable: memo(() => STATIONS.candidates({ state, empire }).length),
		bodies: memo(() => ownedBodies({ state, empire })),
		bases: memo(() => baseFacts({ state, empire })),
		edictResources: memo(() => edictResources({ state, empire })),
		claims: memo(() => AI_CLAIM_TARGETS.reachableAny({ state, empire }).some((system) => !CLAIMS.has({ state, empire, system }))),
	}
}

function planetScope({ facts: owned, body }: { facts: Facts; body: number }): PlanetScope {
	const colony = owned.state.colonies.find((entry) => entry.body === body && entry.empire === owned.empire)
	return { body, colony: colony === undefined ? -1 : colony.id }
}

function planetLeaf({ facts: owned, condition, scope }: ScopedParams & { scope: PlanetScope }): boolean {
	const { state } = owned
	const { bodies, deposits } = state.worlds
	switch (condition.op) {
		case "planet-class":
			return bodies.classId[scope.body] === condition.value
		case "uncleared-blockers":
			return compare({ left: deposits.blockers[scope.body]!.length, cmp: condition.cmp, right: condition.value })
		case "free-district-slots":
		case "free-districts":
			return scope.colony >= 0 && compare({ left: COLONY.freeSlots({ state, colony: scope.colony }), cmp: condition.cmp, right: condition.value })
		case "planet-size":
			return compare({ left: bodies.size[scope.body]!, cmp: condition.cmp, right: condition.value })
		case "planet-deposit":
			return (deposits.deposits[scope.body] ?? []).includes(condition.value)
		case "planet-artificial":
			return ARTIFICIAL_CLASSES.has(bodies.classId[scope.body]!)
		case "planet-colony":
			return scope.colony >= 0
		case "planet-homeworld":
			return bodies.homeEmpire[scope.body]! >= 0
		case "planet-capital":
			return scope.colony >= 0 && SECTOR_RECORDS.coreOf({ state, empire: owned.empire })?.capital === scope.colony
		case "planet-major-capital":
			return scope.colony >= 0 && state.colonies[scope.colony]!.capitalTier >= 2
		case "planet-ascension-tier":
			return scope.colony >= 0 && compare({ left: state.colonies[scope.colony]!.ascensionTier, cmp: condition.cmp, right: condition.value })
		case "planet-pop-amount":
			return scope.colony >= 0 && compare({ left: COLONY.totalPops({ groups: state.colonies[scope.colony]!.groups }), cmp: condition.cmp, right: condition.value })
		case "planet-modifier":
			return scope.colony >= 0 && (SECTOR_RECORDS.ofColony({ state, colony: scope.colony })?.modifiers ?? []).some((modifier) => modifier.id === condition.value)
		case "planet-unity-blocker":
			return (deposits.blockers[scope.body] ?? []).some((id) => (TABLES.blockers().blockers.find((row) => row.id === id)?.clearCost.unity ?? 0) > 0)
		default:
			return false
	}
}

function sizeCompare({ base, cmp, value, ring }: { base: Starbase; cmp: string; value: string; ring: boolean }): boolean {
	const wanted = MIN_RANK_ID(value)
	const ranks = ring ? RING_RANKS : BASE_SCOPE_RANKS
	const wantedRank = ranks.get(wanted)
	if (wantedRank === undefined) return false
	const levelId = (ring ? TABLES.rings().ringLevels : TABLES.starbases().starbaseLevels)[base.level]?.id ?? ""
	const own = ranks.get(levelId)
	return own !== undefined && compare({ left: own, cmp, right: wantedRank })
}

function baseLeaf({ facts: owned, condition, scope }: ScopedParams & { scope: Extract<Scope, { kind: "base" }> }): boolean {
	const { starbase: base, ring } = scope.fact
	switch (condition.op) {
		case "base-upgradable":
			return scope.fact.upgradable
		case "base-size":
			return sizeCompare({ base, cmp: condition.cmp, value: condition.value, ring })
		case "base-module":
			return base.modules.includes(condition.value)
		case "base-upgrading":
			return base.queue.some((order) => order.kind === "level")
		case "base-module-count":
			return compare({ left: base.modules.length, cmp: condition.cmp, right: condition.value })
		case "base-building-count":
			return compare({ left: base.buildings.length, cmp: condition.cmp, right: condition.value })
		case "base-planet":
			return ring && planetHolds({ facts: owned, condition: condition.where, scope: planetScope({ facts: owned, body: (base as Ring).body }) })
		case "system-relay":
			return false
		case "system-capital":
			return owned.state.galaxy.homes[owned.empire] === base.system
		default:
			return false
	}
}

function planetHolds({ facts: owned, condition, scope }: { facts: Facts; condition: BudgetCondition; scope: PlanetScope }): boolean {
	return scoped({ facts: owned, condition, scope: { kind: "planet", ...scope } })
}

function megaLeaf({ condition, scope }: ScopedParams & { scope: Extract<Scope, { kind: "mega" }> }): boolean {
	switch (condition.op) {
		case "megastructure-type":
			return scope.family === condition.value || scope.stage === condition.value
		case "megastructure-upgradable":
			return !scope.upgrading && MEGASTRUCTURES.upgradesOf(scope.stage).length > 0
		case "megastructure-upgrading":
			return scope.upgrading
		default:
			return false
	}
}

function scopedPlanets({ facts: owned, condition }: { facts: Facts; condition: Extract<BudgetCondition, { op: "planets" | "border-planets" }> }): boolean {
	const colonyBodies = condition.op === "planets" ? owned.state.colonies.filter((colony) => colony.empire === owned.empire).map((colony) => colony.body) : owned.bodies()
	let count = 0
	for (const body of colonyBodies) {
		if (!planetHolds({ facts: owned, condition: condition.where, scope: planetScope({ facts: owned, body }) })) continue
		count += 1
		if (condition.cmp === ">" && condition.value === 0) return true
	}
	return compare({ left: count, cmp: condition.cmp, right: condition.value })
}

function scopedBases({ facts: owned, condition }: { facts: Facts; condition: Extract<BudgetCondition, { op: "bases" }> }): boolean {
	let count = 0
	for (const fact of owned.bases()) {
		if (fact.ring === condition.primary) continue
		if (scoped({ facts: owned, condition: condition.where, scope: { kind: "base", fact } })) count += 1
	}
	return compare({ left: count, cmp: condition.cmp, right: condition.value })
}

function scopedMegastructures({ facts: owned, condition }: { facts: Facts; condition: Extract<BudgetCondition, { op: "megastructures" }> }): boolean {
	let count = 0
	for (const site of owned.state.megastructures.sites) {
		if (!MEGASTRUCTURES.holds({ state: owned.state, site, empire: owned.empire })) continue
		if (scoped({ facts: owned, condition: condition.where, scope: { kind: "mega", family: site.family, stage: site.stage, upgrading: site.target !== "" } })) count += 1
	}
	return compare({ left: count, cmp: condition.cmp, right: condition.value })
}

function empireLeaf({ facts: owned, condition }: HoldsParams): boolean {
	const { state, empire } = owned
	const stock = state.stockpiles[empire]!
	switch (condition.op) {
		case "owner":
			return CONDITIONS.evaluate({ predicate: condition.predicate, context: owned.context() })
		case "stockpile":
			return compare({ left: stock.resources[condition.resource as keyof typeof stock.resources] ?? 0, cmp: condition.cmp, right: condition.value })
		case "income":
			return compare({ left: stock.net[condition.resource as keyof typeof stock.net] ?? 0, cmp: condition.cmp, right: condition.value })
		case "naval-used":
			return compare({ left: owned.naval(), cmp: condition.cmp, right: condition.value })
		case "starbase-used":
			return compare({ left: owned.starbases(), cmp: condition.cmp, right: condition.value })
		case "colonies":
			return compare({ left: owned.colonies(), cmp: condition.cmp, right: condition.value })
		case "colonize-plans":
			return compare({ left: owned.plans(), cmp: condition.cmp, right: condition.value })
		case "expansion-plan":
			return owned.frontier()
		case "threat":
			return compare({ left: THREAT.highest({ state, empire }), cmp: condition.cmp, right: condition.value })
		case "exploitable-planets":
			return compare({ left: owned.exploitable(), cmp: condition.cmp, right: condition.value })
		case "recently-lost-war":
			return WAR_RECORDS.recentlyLost({ state, empire })
		case "years-after":
			return compare({ left: Math.max(0, Math.floor(state.day / PROGRESSION.DAYS_PER_YEAR) - condition.start), cmp: condition.cmp, right: condition.value })
		case "potential-claims":
			return owned.claims()
		case "all-traditions":
			return TRADITIONS.availableTrees({ state, empire }).length === 0 && state.traditions[empire]!.trees.every((id) => TRADITIONS.nextTradition({ state, empire, tree: TRADITIONS.treeRow({ id }) }) === undefined)
		case "overlord":
			return SUBJECT_RECORDS.ofOverlord({ state, overlord: empire }).length > 0
		case "edict-active":
			return state.edicts[empire]!.active.includes(condition.value)
		case "spy-network-level":
			return state.espionage.networks.some((network) => network.empire === empire && network.level >= condition.value)
		case "upgradable-fleet":
			return !condition.value
		case "planets":
		case "border-planets":
			return scopedPlanets({ facts: owned, condition })
		case "bases":
			return scopedBases({ facts: owned, condition })
		case "megastructures":
			return scopedMegastructures({ facts: owned, condition })
		case "proposing-resolution":
		case "wants-agreement":
		case "crisis-neighbour":
		case "crisis-faction":
		case "exhibit-locked":
			return false
		case "arkship-fleets":
			return compare({ left: state.actors.nomads.arkships.filter((arkship) => arkship.empire === empire).length, cmp: condition.cmp, right: condition.value })
		case "fleet-base":
			return state.actors.nomads.arkships.some((arkship) => arkship.empire === empire && arkshipHolds({ state, arkship, condition: condition.where }))
		case "star-eaters":
		case "terraform-candidate":
		case "system-border":
			return false
		default:
			return false
	}
}

function scoped({ facts: owned, condition, scope }: ScopedParams): boolean {
	switch (condition.op) {
		case "const":
			return condition.value
		case "and":
			return condition.args.every((arg) => scoped({ facts: owned, condition: arg, scope }))
		case "or":
			return condition.args.some((arg) => scoped({ facts: owned, condition: arg, scope }))
		case "not":
			return !scoped({ facts: owned, condition: condition.arg, scope })
		case "owner":
			return CONDITIONS.evaluate({ predicate: condition.predicate, context: owned.context() })
		default:
			break
	}
	switch (scope.kind) {
		case "planet":
			return planetLeaf({ facts: owned, condition, scope })
		case "base":
			return baseLeaf({ facts: owned, condition, scope })
		case "mega":
			return megaLeaf({ facts: owned, condition, scope })
		default:
			return empireLeaf({ facts: owned, condition })
	}
}

function holds({ facts: owned, condition }: HoldsParams): boolean {
	return scoped({ facts: owned, condition, scope: { kind: "empire" } })
}

function value({ facts: owned, value: spec }: ValueParams): number {
	let total = spec.base
	for (const modifier of spec.modifiers) {
		if (!holds({ facts: owned, condition: modifier.when })) continue
		if (modifier.effect === "factor") total *= modifier.value
		else if (modifier.effect === "add") total += modifier.value
		else total *= Math.floor(owned.state.day / PROGRESSION.DAYS_PER_YEAR)
	}
	return total
}

export const AI_BUDGET_CONDITIONS = { facts, holds, value }
