import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { AI_MEGASTRUCTURE_FIRING } from "@/model/starreach/ai/megastructures/firing" // M47
import { AI_MEGASTRUCTURE_PLACEMENT } from "@/model/starreach/ai/megastructures/placement" // M47
import { AI_BUDGET } from "@/model/starreach/ai/budget"
import { AI_SEAL } from "@/model/starreach/ai/megastructures/seal"
import type { BudgetCategory } from "@/model/starreach/ai/budget/types"
import type { CandidateParams, EmpireParams, FamilyParams, ReserveParams, SiteWeightParams } from "@/model/starreach/ai/megastructures/types"
import { COMMANDS } from "@/model/starreach/commands"
import { MEGASTRUCTURES } from "@/model/starreach/megastructures"
import { MEGASTRUCTURE_OVERCLOCKS } from "@/model/starreach/megastructures/overclocks" // M47
import { MEGASTRUCTURE_SITES } from "@/model/starreach/megastructures/sites"
import { TABLES } from "@/model/starreach/tables"
import { PROJECTS } from "@/model/starreach/territory/projects"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const FAMILIES = [...TABLES.megastructures().families].sort((a, b) => b.aiWeight - a.aiWeight || a.id.localeCompare(b.id))
const SPARE_SHIPS = 2
const RING_FAMILY = "orbital-ring" // M33 rings are built by AI_RINGS
const HABITAT_CLASS = "habitat"
const HAB_FAMILY = HABITAT_CLASS
const RELAY_FAMILY = "hyper-relay"
const CATAPULT_FAMILY = "catapult"
const FURNACE_FAMILY = "arc-furnace"
const SEAL_FAMILY = "shroud-seal" // M46g
const CONSTANTS = TABLES.megastructures().constants[0]!
const FURNACE_MIN_FODDER = 8

function categoryOf({ family }: FamilyParams): BudgetCategory {
	if (family === HAB_FAMILY) return "megastructures_habitat"
	if (family === RELAY_FAMILY) return "megastructures_hyper_relay"
	return "megastructures"
}

function funded({ state, empire, category, cost }: ReserveParams): boolean {
	return AI_BUDGET.affords({ state, empire, category, cost })
}

function habitatPending({ state, empire }: EmpireParams): boolean {
	const { bodies } = state.worlds
	if (state.megastructures.sites.some((site) => site.empire === empire && site.family === HABITAT_CLASS && site.target !== "")) return true
	for (let body = 0; body < bodies.count; body++) {
		if (bodies.classId[body] === HABITAT_CLASS && state.galaxy.systemOwner[bodies.system[body]!] === empire && !state.colonies.some((colony) => colony.body === body)) return true
	}
	return false
}

function neighborHasRelay({ state, system }: Pick<SiteWeightParams, "state" | "system">): boolean {
	const { laneAdjOffset, laneAdjList } = state.galaxy
	for (let index = laneAdjOffset[system]!; index < laneAdjOffset[system + 1]!; index++) {
		const neighbor = laneAdjList[index]!
		if (state.megastructures.sites.some((site) => site.family === RELAY_FAMILY && site.system === neighbor)) return true
	}
	return false
}

function siteWeight({ state, empire, family, system }: SiteWeightParams): number {
	const placed = AI_MEGASTRUCTURE_PLACEMENT.weightOf({ state, empire, family, system }) // M47
	if (placed !== undefined) return placed
	if (family === RELAY_FAMILY) {
		const capital = state.galaxy.homes[empire] === system ? CONSTANTS.relayCapitalWeight : 1
		const colonies = state.colonies.some((colony) => colony.system === system) ? CONSTANTS.relayColonyWeight : 1
		return capital * colonies * (neighborHasRelay({ state, system }) ? CONSTANTS.relayNeighborWeight : 1)
	}
	if (family === FURNACE_FAMILY) {
		return MEGASTRUCTURE_SITES.furnaceHeadroom({ state, empire }) > 0 && MEGASTRUCTURE_SITES.furnaceFodder({ state, system }) >= FURNACE_MIN_FODDER ? 1 : 0
	}
	if (family === SEAL_FAMILY) return AI_SEAL.aiWeight({ state, empire, system }) // M46g 22_shroud_seal.txt:109-165
	if (family === CATAPULT_FAMILY) {
		return state.megastructures.sites.some((site) => site.empire === empire && site.family === CATAPULT_FAMILY) ? 0 : 1
	}
	return 1
}

function ranked({ state, empire, family }: CandidateParams): { system: number; body: number }[] {
	return MEGASTRUCTURE_SITES.candidates({ state, empire, family })
		.map((site) => ({ site, weight: siteWeight({ state, empire, family, system: site.system }) }))
		.filter((entry) => entry.weight > 0)
		.sort((a, b) => b.weight - a.weight)
		.map((entry) => entry.site)
}

function upgrade({ state, empire }: EmpireParams): boolean {
	for (const site of state.megastructures.sites) {
		if (!MEGASTRUCTURES.holds({ state, site, empire }) || site.stage === "" || site.target !== "") continue
		for (const stage of MEGASTRUCTURES.upgradesOf(site.stage)) {
			const command = { kind: "upgrade-megastructure", empire, site: site.id, stage: stage.id } as const
			const category = categoryOf({ family: site.family })
			if (!COMMANDS.validate({ state, command }).accepted || !funded({ state, empire, category, cost: MEGASTRUCTURES.costOf({ state, empire, stage }) })) continue
			AI_BUDGET.apply({ state, command, category })
			return true
		}
	}
	return false
}

function retune({ state, empire }: EmpireParams): void { // M47 README_OVERCLOCKS: the AI only switches to a mode weighing strictly more than the active one
	for (const site of state.megastructures.sites) {
		const current = site.empire === empire ? MEGASTRUCTURE_OVERCLOCKS.active({ state, site }) : undefined
		if (current === undefined) continue
		const better = MEGASTRUCTURE_OVERCLOCKS.modesOf({ stage: site.stage }).filter((mode) => mode.aiWeight > current.aiWeight).sort((a, b) => b.aiWeight - a.aiWeight)
		for (const mode of better) {
			const command = { kind: "set-overclock", empire, site: site.id, mode: mode.id } as const
			const category = categoryOf({ family: site.family })
			if (!COMMANDS.validate({ state, command }).accepted || !funded({ state, empire, category, cost: mode.switchCost })) continue
			AI_BUDGET.apply({ state, command, category })
			return
		}
	}
}

function build({ state, empire }: EmpireParams): boolean {
	const ships = PROJECTS.idleShips({ state, empire, role: "construction" })
	if (ships.length < SPARE_SHIPS) return false
	for (const family of FAMILIES) {
		if (family.id === RING_FAMILY) continue // M33
		if (family.id === HABITAT_CLASS && habitatPending({ state, empire })) continue
		const stage = MEGASTRUCTURES.entryStages(family.id).find((row) => MEGASTRUCTURES.unlocked({ state, empire, stage: row }))
		const category = categoryOf({ family: family.id })
		if (stage === undefined || !funded({ state, empire, category, cost: MEGASTRUCTURES.costOf({ state, empire, stage }) })) continue
		for (const site of ranked({ state, empire, family: family.id })) {
			for (const ship of ships) {
				const command = { kind: "build-megastructure", empire, ship: ship.id, family: family.id, system: site.system, body: site.body } as const
				if (!COMMANDS.validate({ state, command }).accepted) continue
				AI_BUDGET.apply({ state, command, category })
				return true
			}
		}
	}
	return false
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.stockpiles.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire }) || !ACTOR_ROSTER.hasBorders({ state, empire })) continue // M37b: nomads hold no systems
		AI_MEGASTRUCTURE_FIRING.fire({ state, empire }) // M47
		retune({ state, empire }) // M47
		if (MEGASTRUCTURES.inProgress({ state, empire }) >= MEGASTRUCTURES.limitOf({ state, empire })) continue
		if (!upgrade({ state, empire })) build({ state, empire })
	}
}

export const AI_MEGASTRUCTURES = { step, SPARE_SHIPS, funded, categoryOf } // M33 SPARE_SHIPS shared with AI_RINGS
