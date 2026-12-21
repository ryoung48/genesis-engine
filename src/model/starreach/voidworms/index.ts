import { FAUNA_SPECIES } from "@/model/starreach/actors/fauna/species"
import { SITUATION } from "@/model/starreach/situations"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"
import { VOIDWORM_CRISIS } from "@/model/starreach/voidworms/crisis"
import { VOIDWORM_CUTHOLOIDS } from "@/model/starreach/voidworms/cutholoids"
import { VOIDWORM_FLEETS } from "@/model/starreach/voidworms/fleets"
import { VOIDWORM_FRENZIED } from "@/model/starreach/voidworms/frenzied"
import { VOIDWORM_PLAGUE } from "@/model/starreach/voidworms/plague"
import { VOIDWORM_SABOTAGE } from "@/model/starreach/voidworms/sabotage"
import type { SystemRef, SystemsParams } from "@/model/starreach/voidworms/types"

const C = TABLES.voidworms().constants[0]
const COUNTRY = "voidworms"
const SYSTEM_PREFIX = "voidworms-spawn-system-"
const COUNTRY_SITUATION = "voidworm-country-situation"
const MEDIUM_STAGE = 1

function systemsOf({ state }: SystemsParams): number[] {
	const found: number[] = []
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		if (state.worlds.systems.template[system]!.startsWith(SYSTEM_PREFIX)) found.push(system)
	}
	return found
}

function populate({ state, system }: SystemRef): void {
	for (let nest = 0; nest < C.nestsPerSystem; nest++) VOIDWORM_FLEETS.spawnNest({ state, system })
	VOIDWORM_FLEETS.spawn({ state, system, stage: VOIDWORM_FLEETS.SMALL_STAGE, count: C.initialSmall, age: VOIDWORM_FLEETS.ageOf({ stage: VOIDWORM_FLEETS.SMALL_STAGE }) })
	VOIDWORM_FLEETS.spawn({ state, system, stage: MEDIUM_STAGE, count: C.initialMedium, age: VOIDWORM_FLEETS.ageOf({ stage: MEDIUM_STAGE }) })
	VOIDWORM_FLEETS.spawn({ state, system, stage: VOIDWORM_FLEETS.LARGE_STAGE, count: C.initialLarge, age: VOIDWORM_FLEETS.ageOf({ stage: VOIDWORM_FLEETS.LARGE_STAGE }) })
}

function place({ state }: StepParams): void {
	VOIDWORM_CUTHOLOIDS.place({ state })
	const systems = systemsOf({ state })
	if (systems.length === 0) return
	state.voidworms.empire = FAUNA_SPECIES.actorFor({ state, country: COUNTRY, system: systems[0]! })
	state.voidworms.systems = systems
	for (const system of systems) populate({ state, system })
	SITUATION.start({ state, type: COUNTRY_SITUATION, empire: state.voidworms.empire, target: -1 })
}

function colony({ state }: StepParams): void {
	const killed = VOIDWORM_FLEETS.sync({ state })
	const crisis = state.voidworms.phase === "crisis"
	for (const entry of killed) {
		if (entry.stage < 0) state.voidworms.stats.nestsLost += 1
		else if (crisis) VOIDWORM_PLAGUE.killed({ state, system: entry.system, stage: entry.stage })
	}
	if (crisis) VOIDWORM_PLAGUE.victims({ state })
	VOIDWORM_PLAGUE.stages({ state })
	VOIDWORM_FLEETS.age({ state })
	VOIDWORM_FLEETS.breed({ state })
	VOIDWORM_CRISIS.month({ state })
	state.voidworms.stats.peakShipUnits = Math.max(state.voidworms.stats.peakShipUnits, VOIDWORM_FLEETS.units({ state }))
}

function month({ state }: StepParams): void {
	VOIDWORM_CUTHOLOIDS.month({ state })
	VOIDWORM_FRENZIED.month({ state })
	VOIDWORM_SABOTAGE.month({ state })
	if (state.voidworms.empire < 0) return
	state.voidworms.elapsedMonths += 1
	colony({ state })
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Voidworm crisis", source: VOIDWORM_CRISIS.modifierSource }],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [place],
}

export const VOIDWORMS = { registration }
