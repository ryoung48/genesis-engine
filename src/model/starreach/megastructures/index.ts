import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import type { ResourceId, ResourceStock } from "@/model/starreach/economy/types"
import { BODIES } from "@/model/starreach/generation/bodies"
import { DEPOSITS } from "@/model/starreach/generation/deposits"
import { MEGASTRUCTURE_CITADELS } from "@/model/starreach/megastructures/citadels" // M47
import { MEGASTRUCTURE_COOLDOWNS } from "@/model/starreach/megastructures/cooldowns" // M47
import { MEGASTRUCTURE_CRUCIBLES } from "@/model/starreach/megastructures/crucibles" // M43c
import { MEGASTRUCTURE_FEATURES } from "@/model/starreach/megastructures/features" // M47
import { MEGASTRUCTURE_GUNS } from "@/model/starreach/megastructures/guns" // M47
import { MEGASTRUCTURE_OVERCLOCKS } from "@/model/starreach/megastructures/overclocks" // M47
import { MEGASTRUCTURE_SITES } from "@/model/starreach/megastructures/sites"
import { SHROUD_SEAL } from "@/model/starreach/shroud/seal"
import { RING_RECORDS } from "@/model/starreach/starbases/rings/records" // M33
import type {
	ActiveParams,
	BuildParams,
	CapsParams,
	CompleteParams,
	CostParams,
	DayParams,
	DistrictCaps,
	DistrictsParams,
	EmpireRef,
	FireParams, // M47
	HoldsParams,
	MegaSite,
	MegastructureParams,
	MegastructureResult,
	MegastructuresState,
	OverclockParams, // M47
	SiteRef,
	SiteRowRef,
	SpawnParams,
	StageCostParams,
	StageRef,
	UpgradeParams,
} from "@/model/starreach/megastructures/types"
import { CONDITIONS } from "@/model/starreach/conditions"
import { OFFERS } from "@/model/starreach/research/offers"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierKey, ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"
import type { MegastructureStage } from "@/model/starreach/tables/types"
import { PROJECTS } from "@/model/starreach/territory/projects"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.megastructures()
const CONSTANTS = TABLE.constants[0]!
const STAGES = new Map<string, MegastructureStage>(TABLE.megastructureStages.map((row) => [row.id, row]))
const FAMILIES = new Map(TABLE.families.map((row) => [row.id, row]))
const HABITAT_CLASS = "habitat"
const HABITAT_SIZE = 6
const RING_SEGMENT_CLASS = "ring-segment"
const RING_SEGMENT_SIZE = 10
const RING_SECTION_STAGE = "ring-world-section"
const FAMILY_COST_KEYS = new Map<string, ModifierKey>([
	["habitat", "megastructure-cost:habitat"],
	["grand-archive", "megastructure-cost:grand-archive"],
	["gate", "megastructure-cost:gate"],
])
const RELAY_UPKEEP: readonly (readonly [ModifierKey, ResourceId])[] = [
	["relay-upkeep:lattice-crystals", "lattice-crystals"],
	["relay-upkeep:nebular-gas", "nebular-gas"],
	["relay-upkeep:volatile-particulates", "volatile-particulates"],
]
const UNCLAIMED = -1 // M24: ruins belong to nobody until restored
const UNITY = "unity"
const RING_FAMILY = "orbital-ring" // M33
const ENERGY = "energy"
const SCRIPT_ONLY_STAGES: ReadonlySet<string> = new Set(["gate-ruined", RING_SECTION_STAGE, "solar-shell-sphere-ruined", "research-nexus-ruined", "watch-array-ruined", "ring-world-ruined", "orbital-dockyard-ruined", "galactic-crucible-ruined"]) // M24, M43f: ruins are placed by special systems, never built

function empty(): MegastructuresState {
	return { nextSite: 0, sites: [], overclocks: [], cooldowns: [] } // M47
}

function entryStages(family: string): MegastructureStage[] {
	return TABLE.megastructureStages.filter(
		(stage) => stage.family === family && stage.upgradeFrom.length === 0 && !SCRIPT_ONLY_STAGES.has(stage.id),
	)
}

function upgradesOf(stage: string): MegastructureStage[] {
	return TABLE.megastructureStages.filter((row) => row.upgradeFrom.includes(stage) && !SCRIPT_ONLY_STAGES.has(row.id))
}

function limitOf({ state, empire }: EmpireRef): number {
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	return CONSTANTS.megastructureLimit + (mods["megastructure-limit"] ?? 0)
}

function inProgress({ state, empire }: EmpireRef): number {
	return state.megastructures.sites.filter((site) => site.empire === empire && site.target !== "" && site.family !== RING_FAMILY).length // M33 a ring is a colony starbase, not a limited megastructure
}

function unlocked({ state, empire, stage }: StageRef): boolean {
	const techs = state.techs[empire] ?? []
	return stage.prerequisites.every((tech) => techs.includes(tech))
}

function empireMods({ state, empire }: EmpireRef): ModifierSet {
	return MODIFIERS.of({ state, scope: { kind: "empire", empire } })
}

function costOf({ state, empire, stage }: StageCostParams): Record<string, number> {
	const mods = empireMods({ state, empire })
	const familyKey = FAMILY_COST_KEYS.get(stage.family)
	const shared = 1 + (mods["megastructure-cost"] ?? 0) + (familyKey === undefined ? 0 : (mods[familyKey] ?? 0))
	const cost: Record<string, number> = {}
	for (const [resource, amount] of Object.entries(stage.cost)) {
		const factor = resource === UNITY ? shared + (mods["megastructure-cost:unity"] ?? 0) : shared
		cost[resource] = amount * Math.max(0, factor)
	}
	return cost
}

function daysOf({ state, empire, stage }: StageCostParams): number {
	const rate = Math.max(1 + (empireMods({ state, empire })["megastructure-build-speed"] ?? 0), CONSTANTS.buildSpeedFloor)
	return Math.ceil(stage.buildDays / rate)
}

function affordable({ state, empire, cost }: CostParams): boolean {
	const stock = state.stockpiles[empire]!.resources
	return Object.entries(cost).every(([resource, amount]) => stock[resource as ResourceId] >= amount)
}

function pay({ state, empire, cost }: CostParams): void {
	const stock = state.stockpiles[empire]!.resources
	for (const [resource, amount] of Object.entries(cost)) stock[resource as ResourceId] -= amount
}

function siteOf({ state, site }: SiteRef): MegaSite | undefined {
	return state.megastructures.sites.find((row) => row.id === site)
}

function validateBuild({ state, command }: BuildParams): MegastructureResult {
	const family = FAMILIES.get(command.family)
	if (family === undefined) return { accepted: false, reason: "unknown-family" }
	const checked = PROJECTS.checkShip({ state, empire: command.empire, ship: command.ship, role: "construction" })
	if ("reason" in checked) {
		const reason = checked.reason
		return { accepted: false, reason: reason === "not-owner" || reason === "ship-busy" ? reason : "unknown-ship" }
	}
	const verdict = MEGASTRUCTURE_SITES.check({ state, empire: command.empire, family: command.family, system: command.system, body: command.body })
	if ("reason" in verdict) return { accepted: false, reason: verdict.reason }
	const stage = entryStages(command.family).find((row) => unlocked({ state, empire: command.empire, stage: row }) && ruleOpen({ state, empire: command.empire, stage: row }))
	if (stage === undefined) return { accepted: false, reason: "missing-tech" }
	if (inProgress({ state, empire: command.empire }) >= limitOf({ state, empire: command.empire })) return { accepted: false, reason: "limit-reached" }
	if (!affordable({ state, empire: command.empire, cost: costOf({ state, empire: command.empire, stage }) })) return { accepted: false, reason: "unaffordable" }
	if (!PROJECTS.reachable({ state, ship: command.ship, system: command.system })) return { accepted: false, reason: "unreachable" }
	return { accepted: true }
}

function ruleOpen({ state, empire, stage }: StageRef): boolean {
	return CONDITIONS.evaluate({ predicate: stage.potential, context: OFFERS.context({ state, empire }) })
}

function holds({ state, site, empire }: HoldsParams): boolean {
	return site.empire === empire || (site.empire === UNCLAIMED && state.galaxy.systemOwner[site.system] === empire)
}

function validateUpgrade({ state, command }: UpgradeParams): MegastructureResult {
	const site = siteOf({ state, site: command.site })
	if (site === undefined) return { accepted: false, reason: "unknown-site" }
	if (!holds({ state, site, empire: command.empire })) return { accepted: false, reason: "not-owner" }
	if (site.target !== "") return { accepted: false, reason: "wrong-stage" }
	if (MEGASTRUCTURE_CRUCIBLES.halted({ state, site })) return { accepted: false, reason: "halted" } // M43f: infernals.10530 set_halted
	const stage = STAGES.get(command.stage)
	if (stage === undefined) return { accepted: false, reason: "unknown-stage" }
	if (!stage.upgradeFrom.includes(site.stage) || SCRIPT_ONLY_STAGES.has(stage.id)) return { accepted: false, reason: "wrong-stage" }
	if (!unlocked({ state, empire: command.empire, stage })) return { accepted: false, reason: "missing-tech" }
	if (!ruleOpen({ state, empire: command.empire, stage })) return { accepted: false, reason: "locked" }
	if (inProgress({ state, empire: command.empire }) >= limitOf({ state, empire: command.empire })) return { accepted: false, reason: "limit-reached" }
	if (!affordable({ state, empire: command.empire, cost: costOf({ state, empire: command.empire, stage }) })) return { accepted: false, reason: "unaffordable" }
	return { accepted: true }
}

function validateOverclock({ state, command }: OverclockParams): MegastructureResult { // M47
	const site = siteOf({ state, site: command.site })
	if (site === undefined) return { accepted: false, reason: "unknown-site" }
	if (site.empire !== command.empire) return { accepted: false, reason: "not-owner" }
	if (site.target !== "") return { accepted: false, reason: "wrong-stage" }
	const mode = MEGASTRUCTURE_OVERCLOCKS.modesOf({ stage: site.stage }).find((row) => row.id === command.mode)
	if (mode === undefined || mode.id === MEGASTRUCTURE_OVERCLOCKS.active({ state, site })?.id) return { accepted: false, reason: "unknown-mode" }
	if (!CONDITIONS.evaluate({ predicate: mode.potential, context: OFFERS.context({ state, empire: command.empire }) })) return { accepted: false, reason: "locked" }
	if (!MEGASTRUCTURE_COOLDOWNS.ready({ state, kind: "overclock", id: site.id })) return { accepted: false, reason: "cooldown" }
	if (!affordable({ state, empire: command.empire, cost: mode.switchCost })) return { accepted: false, reason: "unaffordable" }
	return { accepted: true }
}

function validateFire({ state, command }: FireParams): MegastructureResult { // M47
	const site = siteOf({ state, site: command.site })
	if (site === undefined) return { accepted: false, reason: "unknown-site" }
	if (site.empire !== command.empire) return { accepted: false, reason: "not-owner" }
	return MEGASTRUCTURE_GUNS.validate({ state, command, site })
}

function validate({ state, command }: MegastructureParams): MegastructureResult {
	if (state.stockpiles[command.empire] === undefined) return { accepted: false, reason: "not-owner" }
	switch (command.kind) {
		case "build-megastructure":
			return validateBuild({ state, command })
		case "upgrade-megastructure":
			return validateUpgrade({ state, command })
		case "set-overclock":
			return validateOverclock({ state, command })
		case "fire-dyson-gun":
			return validateFire({ state, command })
	}
}

function applyOverclock({ state, command }: OverclockParams): void { // M47
	const site = siteOf({ state, site: command.site })!
	const mode = MEGASTRUCTURE_OVERCLOCKS.row({ id: command.mode })!
	pay({ state, empire: command.empire, cost: mode.switchCost })
	state.megastructures.overclocks.find((entry) => entry.site === site.id)!.mode = mode.id
	MEGASTRUCTURE_COOLDOWNS.start({ state, kind: "overclock", id: site.id, days: CONSTANTS.overclockCooldown })
}

function apply({ state, command }: MegastructureParams): void {
	if (command.kind === "set-overclock") return applyOverclock({ state, command })
	if (command.kind === "fire-dyson-gun") return MEGASTRUCTURE_GUNS.fire({ state, command, site: siteOf({ state, site: command.site })! })
	if (command.kind === "upgrade-megastructure") {
		const site = siteOf({ state, site: command.site })!
		const stage = STAGES.get(command.stage)!
		pay({ state, empire: command.empire, cost: costOf({ state, empire: command.empire, stage }) })
		site.empire = command.empire
		site.target = stage.id
		site.remaining = daysOf({ state, empire: command.empire, stage })
		return
	}
	const stage = entryStages(command.family).find((row) => unlocked({ state, empire: command.empire, stage: row }) && ruleOpen({ state, empire: command.empire, stage: row }))!
	pay({ state, empire: command.empire, cost: costOf({ state, empire: command.empire, stage }) })
	const days = daysOf({ state, empire: command.empire, stage })
	const { megastructures } = state
	const body = command.body >= 0 ? command.body : MEGASTRUCTURE_SITES.starOf({ state, system: command.system })
	megastructures.sites.push({
		id: megastructures.nextSite++,
		empire: command.empire,
		family: command.family,
		stage: "",
		target: stage.id,
		system: command.system,
		body,
		ship: command.ship,
		remaining: days,
	})
	PROJECTS.start({ state, project: { kind: "megastructure", empire: command.empire, ship: command.ship, system: command.system, body, remaining: days } })
}

function habitatDistricts({ state, system }: DistrictsParams): number {
	const majors = MEGASTRUCTURE_SITES.planetsOf({ state, system }).length
	return Math.floor(CONSTANTS.habitatBaseDistricts + CONSTANTS.habitatMajorShare * majors)
}

function caps({ state, host, slots }: CapsParams): DistrictCaps {
	const held = state.worlds.deposits.deposits[host] ?? []
	const deposit = (kind: string) => held.some((id) => TABLES.deposits().deposits.find((row) => row.id === id)?.station === kind)
	return {
		generatorCap: deposit("mining") ? slots : Math.ceil(slots / 2),
		miningCap: deposit("mining") ? slots : Math.ceil(slots / 2),
		farmingCap: 0,
	}
}

function spawnBody({ state, site, stage }: SpawnParams): void {
	const { bodies } = state.worlds
	if (stage.onComplete === "habitat") {
		const slots = habitatDistricts({ state, system: site.system })
		BODIES.add({
			state,
			draft: {
				system: site.system,
				parent: -1,
				classId: HABITAT_CLASS,
				size: HABITAT_SIZE,
				orbit: bodies.orbit[site.body]!,
				angle: bodies.angle[site.body]! + 0.1,
				districtSlots: slots,
				...caps({ state, host: site.body, slots }),
			},
		})
		return
	}
	const slots = DEPOSITS.slots({ size: RING_SEGMENT_SIZE, blockers: [] })
	BODIES.add({
		state,
		draft: {
			system: site.system,
			parent: -1,
			classId: RING_SEGMENT_CLASS,
			size: RING_SEGMENT_SIZE,
			orbit: bodies.orbit[site.body]!,
			angle: (site.id % CONSTANTS.ringSections) * (Math.PI / 2),
			districtSlots: slots,
			generatorCap: slots,
			miningCap: slots,
			farmingCap: slots,
		},
	})
}

function splitRing({ state, site }: SiteRowRef): void {
	for (const planet of MEGASTRUCTURE_SITES.planetsOf({ state, system: site.system })) BODIES.remove({ state, body: planet })
	for (let section = 0; section < CONSTANTS.ringSections; section++) {
		state.megastructures.sites.push({ ...site, id: state.megastructures.nextSite++, stage: RING_SECTION_STAGE, target: "", ship: -1, remaining: 0 })
	}
}

function finish({ state, site }: SiteRowRef): void {
	const stage = STAGES.get(site.target)!
	site.stage = stage.id
	site.target = ""
	site.remaining = 0
	site.ship = -1
	MEGASTRUCTURE_OVERCLOCKS.settle({ state, site }) // M47
	MEGASTRUCTURE_FEATURES.apply({ state, site }) // M47
	if (stage.onComplete === "citadel") MEGASTRUCTURE_CITADELS.grow({ state, site, stage }) // M47
	if (stage.onComplete === "crucible") MEGASTRUCTURE_CRUCIBLES.complete({ state, site }) // M43c
	if (stage.onComplete === "orbital-ring") { // M33 the site becomes the colony's starbase ring
		state.megastructures.sites.splice(state.megastructures.sites.indexOf(site), 1)
		RING_RECORDS.found({ state, empire: site.empire, body: site.body })
		return
	}
	if (stage.onComplete === "ring-sections") {
		const { sites } = state.megastructures
		sites.splice(sites.indexOf(site), 1)
		splitRing({ state, site })
		return
	}
	if (stage.onComplete === "habitat" || stage.onComplete === "ring-segment") spawnBody({ state, site, stage })
}

function complete({ state, project }: CompleteParams): void {
	const site = state.megastructures.sites.find((row) => row.ship === project.ship && row.target !== "")
	if (site !== undefined) finish({ state, site })
}

function day({ state }: DayParams): void {
	for (const site of [...state.megastructures.sites]) {
		if (site.target === "") continue
		if (site.ship >= 0 && state.territory.projects.some((project) => project.ship === site.ship)) continue
		if (MEGASTRUCTURE_CRUCIBLES.halted({ state, site })) continue // M43f
		site.remaining -= 1
		if (site.remaining <= 0) finish({ state, site })
	}
}

function income({ state, empire }: EmpireRef): ResourceStock {
	const total = RESOURCE_STOCK.zero()
	const mods = empireMods({ state, empire })
	const upkeepMult = Math.max(0, 1 + (mods["megastructure-upkeep"] ?? 0))
	const energyMult = Math.max(0, 1 + (mods["megastructure-upkeep"] ?? 0) + (mods["megastructure-upkeep:energy"] ?? 0))
	for (const site of state.megastructures.sites) {
		if (site.empire !== empire || site.stage === "") continue
		const stage = STAGES.get(site.stage)!
		const mode = MEGASTRUCTURE_OVERCLOCKS.active({ state, site }) // M47
		for (const [resource, amount] of Object.entries(mode?.produces ?? stage.produces)) total[resource as ResourceId] += amount
		if (stage.onComplete === "shroud-seal") total.unity += SHROUD_SEAL.income({ state, empire }) // M46g 22_shroud_seal.txt:25-33
		for (const [resource, amount] of Object.entries(mode?.upkeep ?? {})) total[resource as ResourceId] -= amount * (resource === ENERGY ? energyMult : upkeepMult) // M43c: overclock_types/01_overclock_types.txt:1-70 upkeep
		for (const [resource, amount] of Object.entries(stage.upkeep)) total[resource as ResourceId] -= amount * (resource === ENERGY ? Math.max(0, energyMult + (mode?.energyUpkeepMult ?? 0)) : upkeepMult)
		if (stage.onComplete !== "relay-active") continue
		for (const [key, resource] of RELAY_UPKEEP) total[resource] -= mods[key] ?? 0
	}
	return total
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire") return {}
	const total: Record<string, number> = {}
	for (const site of state.megastructures.sites) {
		if (site.empire !== scope.empire || site.stage === "") continue
		for (const entry of STAGES.get(site.stage)!.modifiers) total[entry.key] = (total[entry.key] ?? 0) + entry.value
		if (STAGES.get(site.stage)!.onComplete === "shroud-seal") total["naval-cap"] = (total["naval-cap"] ?? 0) + SHROUD_SEAL.navalCap({ state, empire: scope.empire }) // M46g 22_shroud_seal.txt:35-42
		for (const entry of MEGASTRUCTURE_OVERCLOCKS.active({ state, site })?.modifiers ?? []) total[entry.key] = (total[entry.key] ?? 0) + entry.value // M43c
	}
	return total as ModifierSet
}

function activeSites({ state, empire, completion }: ActiveParams): MegaSite[] {
	return state.megastructures.sites.filter((site) => site.empire === empire && STAGES.get(site.stage)?.onComplete === completion)
}

function reachOf({ site }: { site: MegaSite }): number {
	return STAGES.get(site.stage)?.reach ?? 0
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Megastructures", source: modifierSource }],
	aiSteps: [],
	monthlySteps: [],
	generationSteps: [],
}

export const MEGASTRUCTURES = {
	registration,
	empty,
	entryStages,
	upgradesOf,
	holds,
	limitOf,
	inProgress,
	unlocked,
	validate,
	apply,
	complete,
	day,
	income,
	costOf,
	daysOf,
	activeSites,
	reachOf,
}
