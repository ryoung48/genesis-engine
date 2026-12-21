import { MODIFIERS } from "@/model/starreach/modifiers"
import { COLONY } from "@/model/starreach/colonies"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { BODIES } from "@/model/starreach/generation/bodies"
import { SPECIES_HABITABILITY } from "@/model/starreach/generation/habitability"
import { GOVERNMENT } from "@/model/starreach/government"
import { POPS } from "@/model/starreach/pops"
import { SPECIES } from "@/model/starreach/species"
import type {
	BestOfParams,
	BestSpecies,
	BodyParams,
	ColonistsParams,
	ColonizeParams,
	ColonyCandidate,
	ColonyCandidatesParams,
	ColonyRef,
	CompleteParams,
	HabitabilityParams,
	SpeciesHabitabilityParams,
} from "@/model/starreach/territory/colonization/types"
import { SHROUD_OBJECTIVES } from "@/model/starreach/shroud/objectives"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"
import { PROJECTS } from "@/model/starreach/territory/projects"
import type { ProjectResult } from "@/model/starreach/territory/projects/types"

const MONTHLY_GROWTH = TABLES.economy().constants[0].colonyMonthlyGrowth
const LANDING_CITY_DISTRICTS = 1
const COLONIZABLE_MIN_HABITABILITY = 0

const XENOPHOBE = "insular"

function habitabilityOf({ state, empire, body, species }: SpeciesHabitabilityParams): number {
	return SPECIES_HABITABILITY.of({
		species: state.species[species]!,
		planetClass: state.worlds.bodies.classId[body]!,
		homeworld: species === empire && state.worlds.bodies.homeEmpire[body] === empire,
	})
}

function colonists({ state, empire }: ColonistsParams): number[] {
	const xenophobe = GOVERNMENT.ethicPoints({ government: state.governments[empire]! })[XENOPHOBE] !== undefined
	const held = new Set<number>()
	for (const colony of state.colonies) {
		if (colony.empire !== empire) continue
		for (const group of colony.groups) if (group.count > 0) held.add(group.speciesId)
	}
	return [...held]
		.filter((species) => POPS.rightsOf({ state, empire, species })?.citizenship !== "undesirable")
		.filter((species) => !xenophobe || SPECIES.root({ state, species }) === empire)
		.sort((a, b) => a - b)
}

function bestOf({ state, empire, body, species: pool }: BestOfParams): BestSpecies {
	let best: BestSpecies = { species: empire, habitability: 0 }
	for (const species of pool) {
		const habitability = habitabilityOf({ state, empire, body, species })
		if (habitability > best.habitability) best = { species, habitability }
	}
	return best
}

function bestSpecies({ state, empire, body }: HabitabilityParams): BestSpecies {
	return bestOf({ state, empire, body, species: colonists({ state, empire }) })
}

function colonized({ state, body }: BodyParams): boolean {
	return state.colonies.some((colony) => colony.body === body) || state.actors.primitives.some((native) => native.body === body && native.status === "native") // M23: native worlds are occupied
}

function occupied({ state }: StepParams): Set<number> {
	const found = new Set<number>()
	for (const colony of state.colonies) found.add(colony.body)
	for (const native of state.actors.primitives) if (native.status === "native") found.add(native.body)
	return found
}

function candidates({ state, empire }: ColonyCandidatesParams): ColonyCandidate[] {
	const found: ColonyCandidate[] = []
	const pool = colonists({ state, empire })
	const taken = occupied({ state })
	state.galaxy.systemOwner.forEach((owner, system) => {
		if (owner !== empire) return
		for (const body of BODIES.ofSystem({ state, system })) {
			if (taken.has(body) || PROJECTS.targeted({ state, kind: "colony", target: body })) continue
			const { species, habitability } = bestOf({ state, empire, body, species: pool })
			if (habitability > COLONIZABLE_MIN_HABITABILITY) found.push({ body, habitability, species })
		}
	})
	return found
}

const MIN_HABITABILITY = TABLES.habitability().constants[0].aiMinHabitabilityToColonize

function stranded({ state, empire }: ColonyCandidatesParams): boolean {
	let found = false
	const pool = colonists({ state, empire })
	const taken = occupied({ state })
	state.galaxy.systemOwner.forEach((owner, system) => {
		if (found || owner !== empire) return
		for (const body of BODIES.ofSystem({ state, system })) {
			if (!TABLES.colonizable(state.worlds.bodies.classId[body]!) || taken.has(body)) continue
			if (bestOf({ state, empire, body, species: pool }).habitability < MIN_HABITABILITY) found = true
		}
	})
	return found
}

function validate({ state, command }: ColonizeParams): ProjectResult {
	const { empire, body } = command
	const checked = PROJECTS.checkShip({ state, empire, ship: command.ship, role: "colony" })
	if (!checked.accepted) return checked
	if (!Number.isInteger(body) || body < 0 || body >= state.worlds.bodies.count) {
		return { accepted: false, reason: "unknown-body" }
	}
	if (state.galaxy.systemOwner[state.worlds.bodies.system[body]!] !== empire) {
		return { accepted: false, reason: "not-owned-system" }
	}
	if (colonized({ state, body })) return { accepted: false, reason: "already-colonized" }
	if (bestSpecies({ state, empire, body }).habitability <= COLONIZABLE_MIN_HABITABILITY) {
		return { accepted: false, reason: "not-habitable" }
	}
	if (PROJECTS.targeted({ state, kind: "colony", target: body })) return { accepted: false, reason: "targeted" }
	if (!PROJECTS.reachable({ state, ship: command.ship, system: state.worlds.bodies.system[body]! })) {
		return { accepted: false, reason: "unreachable" }
	}
	return { accepted: true }
}

function apply({ state, command }: ColonizeParams): void {
	const { empire, ship, body } = command
	PROJECTS.start({
		state,
		project: { kind: "colony", empire, ship, system: state.worlds.bodies.system[body]!, body, remaining: 0 },
	})
}

function land({ state, project }: CompleteParams): void {
	const fleet = FLEETS.find({ state, id: project.ship })!
	FLEETS.remove({ state, fleet })
	SHIPS.refreshUpkeep({ state, empire: project.empire })
	const colony = COLONY.create({ state, empire: project.empire, body: project.body, pops: 0 })
	colony.development = 0
	colony.districts.city = LANDING_CITY_DISTRICTS
	const { species } = bestSpecies({ state, empire: project.empire, body: project.body })
	if (species === project.empire) return
	const ethic = colony.groups[0]!.ethic
	colony.groups = []
	const rights = POPS.rightsOf({ state, empire: project.empire, species })
	POPS.addGroup({ state, colony: colony.id, speciesId: species, ethic: rights?.citizenship === "full" ? ethic : "", count: 0 })
}

function developmentSpeed({ state, colony }: ColonyRef): number {
	return Math.max(0, 1 + ((COLONY.modifiers({ state, colony: colony.id }) as Record<string, number | undefined>)["colony-development-speed"] ?? 0))
}

function finish({ state, colony }: ColonyRef): void {
	colony.development = COLONY.COLONY_POPS_REQUIRED
	const startCity = MODIFIERS.of({ state, scope: { kind: "empire", empire: colony.empire } })["colony-start-city-districts"] ?? 0
	colony.districts.city += Math.max(0, Math.floor(startCity))
	SHROUD_OBJECTIVES.count({ state, empire: colony.empire, objective: "establish-colony", amount: 1 })
}

function month({ state }: StepParams): void {
	for (const colony of state.colonies) {
		if (!COLONY.developing({ colony })) continue
		colony.development = Math.min(COLONY.COLONY_POPS_REQUIRED, colony.development + MONTHLY_GROWTH * developmentSpeed({ state, colony }))
		if (colony.development >= COLONY.COLONY_POPS_REQUIRED) finish({ state, colony })
		for (const group of colony.groups) group.count = colony.development
	}
}

export const COLONIZATION = { colonists, bestSpecies, stranded, candidates, validate, apply, land, month }
