import { BODIES } from "@/model/starreach/generation/bodies"
import { INFERNAL_WORLD } from "@/model/starreach/infernals/world"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { RING_RECORDS } from "@/model/starreach/starbases/rings/records" // M33
import { MEGASTRUCTURE_CITADELS } from "@/model/starreach/megastructures/citadels" // M47
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { FamilyQuery, RuleQuery, SiteQuery, SiteVerdict } from "@/model/starreach/megastructures/sites/types"
import { TABLES } from "@/model/starreach/tables"
import type { MegastructureFamily, PlanetClass } from "@/model/starreach/tables/types"

const SWARM_DEPOSITS = new Set(TABLES.deposits().deposits.filter((row) => row.station === "mining" || row.station === "research").map((row) => row.id)) // M47 18_dyson_swarm.txt 160-175
const RESEARCH_DEPOSITS = new Set(TABLES.deposits().deposits.filter((row) => row.station === "research").map((row) => row.id))
const CLASSES = new Map<string, PlanetClass>(TABLES.planetClasses().classes.map((row) => [row.id, row]))
const FAMILIES = new Map<string, MegastructureFamily>(TABLES.megastructures().families.map((row) => [row.id, row]))
const EXOTIC_STARS = new Set(["black-hole", "neutron-star", "pulsar"])
const CATAPULT_STARS = new Set(["neutron-star", "pulsar"])
const CONSTANTS = TABLES.megastructures().constants[0]!
const HABITAT_FAMILY = "habitat"
const GATE_FAMILY = "gate"
const RELAY_FAMILY = "hyper-relay"
const SHELL_FAMILY = "solar-shell"
const FURNACE_FAMILY = "arc-furnace"
const MOLTEN_CLASS = "molten"
const RING_FAMILY = "orbital-ring" // M33
const ARTIFICIAL_CLASSES: ReadonlySet<string> = new Set(["habitat", "ring-segment"]) // M33
const CITADEL_FAMILY = "deep-space-citadel" // M47
const SEAL_FAMILY = "shroud-seal" // M46g
const COEXISTING_FAMILIES: ReadonlySet<string> = new Set([GATE_FAMILY, HABITAT_FAMILY, RELAY_FAMILY, RING_FAMILY, CITADEL_FAMILY, SEAL_FAMILY]) // M33 15_orbital_ring.txt construction_blocks_and_blocked_by = none, M47 19_deep_space_citadel.txt 17 (self_type only), M46g 22_shroud_seal.txt construction_blocks_and_blocked_by = none

function starOf({ state, system }: Pick<SiteQuery, "state" | "system">): number {
	return BODIES.ofSystem({ state, system }).find((body) => BODIES.isStar({ state, body })) ?? -1
}

function planetsOf({ state, system }: Pick<SiteQuery, "state" | "system">): number[] {
	return BODIES.ofSystem({ state, system }).filter((body) => {
		const row = CLASSES.get(state.worlds.bodies.classId[body]!)
		return row !== undefined && !row.isStar && !row.isAsteroid && state.worlds.bodies.parent[body]! < 0
	})
}

function kindOf(starClass: string): "single" | "multiple" {
	return starClass.startsWith("binary") || starClass.startsWith("trinary") ? "multiple" : "single"
}

function siteBuilt({ state, system }: Pick<SiteQuery, "state" | "system">): boolean {
	return state.megastructures.sites.some((site) => site.system === system && !COEXISTING_FAMILIES.has(site.family))
}

function familyIn({ state, system, family }: FamilyQuery): boolean {
	return state.megastructures.sites.some((site) => site.system === system && site.family === family)
}

function furnaceHeadroom({ state, empire }: Pick<SiteQuery, "state" | "empire">): number {
	const limit = CONSTANTS.arcFurnaceBaseLimit + (MODIFIERS.of({ state, scope: { kind: "empire", empire } })["arc-furnace-limit"] ?? 0)
	return limit - state.megastructures.sites.filter((site) => site.empire === empire && site.family === FURNACE_FAMILY).length
}

function furnaceFodder({ state, system }: Pick<SiteQuery, "state" | "system">): number {
	const { bodies, deposits } = state.worlds
	return BODIES.ofSystem({ state, system }).filter((body) => {
		const row = CLASSES.get(bodies.classId[body]!)
		if (row === undefined || row.isStar || row.colonizable) return false
		return !(deposits.deposits[body] ?? []).some((id) => RESEARCH_DEPOSITS.has(id))
	}).length
}

function swarmsOf({ state, empire }: Pick<SiteQuery, "state" | "empire">): number { // M47 dyson_swarm_counter: swarms and the spheres they became, not restored ruins
	return state.megastructures.sites.filter((site) => site.empire === empire && site.family === SHELL_FAMILY && !(site.stage || site.target).includes("restored")).length
}

function holds({ state, empire, family, system, body, rule }: RuleQuery): boolean {
	const { bodies, systems } = state.worlds
	const starClass = systems.starClass[system]!
	switch (rule) {
		case "inside-border":
			return state.galaxy.systemOwner[system] === empire
		case "surveyed-system":
			return KNOWLEDGE.isSurveyed({ state, empire, system })
		case "no-other-megastructure":
			return !siteBuilt({ state, system })
		case "one-per-empire":
			return !state.megastructures.sites.some((site) => site.empire === empire && site.family === family)
		case "planet-major": {
			const row = CLASSES.get(bodies.classId[body]!)
			return row !== undefined && !row.isStar && !row.isAsteroid && bodies.parent[body]! < 0
		}
		case "planet-not-habitable":
			return CLASSES.get(bodies.classId[body]!)?.colonizable !== true
		case "capital-system":
			return state.galaxy.homes[empire] === system
		case "no-colonizable-planets":
			return !planetsOf({ state, system }).some((planet) => CLASSES.get(bodies.classId[planet]!)?.colonizable === true)
		case "no-colonies":
			return !state.colonies.some((colony) => colony.system === system)
		case "single-star":
			return kindOf(starClass) === "single"
		case "no-exotic-star":
			return !EXOTIC_STARS.has(starClass)
		case "no-black-hole":
			return starClass !== "black-hole"
		case "black-hole":
			return starClass === "black-hole"
		case "has-planets":
			return planetsOf({ state, system }).length > 0
		case "no-relay-in-system":
			return !familyIn({ state, system, family: RELAY_FAMILY })
		case "no-seal-in-system": // M46g 22_shroud_seal.txt possible: NOT has_megastructure = shroud_seal
			return !familyIn({ state, system, family: SEAL_FAMILY })
		case "no-solar-shell":
			return !familyIn({ state, system, family: SHELL_FAMILY })
		case "no-arc-furnace-in-system":
			return !familyIn({ state, system, family: FURNACE_FAMILY })
		case "arc-furnace-limit":
			return furnaceHeadroom({ state, empire }) >= 0
		case "molten-planet":
			return bodies.classId[body] === MOLTEN_CLASS
		case "neutron-or-pulsar":
			return BODIES.ofSystem({ state, system }).some((star) => BODIES.isStar({ state, body: star }) && CATAPULT_STARS.has(bodies.classId[star]!))
		case "own-colony": // M33
			return state.colonies.some((colony) => colony.body === body && colony.empire === empire)
		case "no-megastructure-on-planet": // M33
			return !state.megastructures.sites.some((site) => site.body === body)
		case "no-ring-on-planet": // M33
			return RING_RECORDS.ofBody({ state, body }) === undefined
		case "system-pop-amount": // M39
			return state.colonies.filter((colony) => colony.system === system && colony.empire === empire).reduce((sum, colony) => sum + colony.groups.reduce((total, group) => total + group.count, 0), 0) >= CONSTANTS.archiveMinPopAmount
		case "not-artificial": // M33
			return !ARTIFICIAL_CLASSES.has(bodies.classId[body]!)
		case "citadel-limit": // M47 19_deep_space_citadel.txt 94-100
			return MEGASTRUCTURE_CITADELS.inSystem({ state, system }) < (MODIFIERS.of({ state, scope: { kind: "empire", empire } })["citadel-limit"] ?? 0)
		case "swarm-limit": // M47 18_dyson_swarm.txt 128-136 (the file tests <= before the build and the AI stops at >=; we use <)
			return swarmsOf({ state, empire }) < (MODIFIERS.of({ state, scope: { kind: "empire", empire } })["swarm-limit"] ?? 0)
		case "stable-star": // M43d 18_dyson_swarm.txt:165-170 (the red giant origin star carries the flag until infernals.50 or .60 clears it)
			return !INFERNAL_WORLD.unstable({ state, system })
		case "star-station-deposit": // M47
			return (state.worlds.deposits.deposits[starOf({ state, system })] ?? []).some((id) => SWARM_DEPOSITS.has(id))
		case "no-habitat-in-system":
			return !BODIES.ofSystem({ state, system }).some((planet) => bodies.classId[planet] === "habitat")
	}
}

function check(query: SiteQuery): SiteVerdict {
	const family = FAMILIES.get(query.family)!
	const { state, system, body } = query
	if (!Number.isInteger(system) || system < 0 || system >= state.worlds.systems.count) return { ok: false, reason: "unknown-system" }
	if (family.site === "planet") {
		const inSystem = Number.isInteger(body) && body >= 0 && body < state.worlds.bodies.count && state.worlds.bodies.system[body] === system
		if (!inSystem) return { ok: false, reason: "invalid-body" }
	}
	for (const rule of family.rules) {
		if (!holds({ ...query, rule })) return { ok: false, reason: "site-rule-failed" }
	}
	return { ok: true }
}

function candidates({ state, empire, family }: Pick<SiteQuery, "state" | "empire" | "family">): { system: number; body: number }[] {
	const row = FAMILIES.get(family)!
	const found: { system: number; body: number }[] = []
	state.galaxy.systemOwner.forEach((owner, system) => {
		if (owner !== empire) return
		if (row.site === "planet") {
			for (const body of BODIES.ofSystem({ state, system })) {
				if (!BODIES.isStar({ state, body }) && check({ state, empire, family, system, body }).ok) found.push({ system, body })
			}
		} else if (check({ state, empire, family, system, body: -1 }).ok) found.push({ system, body: starOf({ state, system }) })
	})
	return found
}

export const MEGASTRUCTURE_SITES = { check, candidates, planetsOf, starOf, furnaceHeadroom, furnaceFodder, starKind: kindOf }
