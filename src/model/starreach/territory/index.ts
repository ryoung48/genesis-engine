import { COLONIZATION } from "@/model/starreach/territory/colonization"
import { NATIVE_ACTIONS } from "@/model/starreach/actors/primitives/actions" // M23
import { MEGASTRUCTURES } from "@/model/starreach/megastructures"
import { OUTPOSTS } from "@/model/starreach/territory/outposts"
import { PROJECTS } from "@/model/starreach/territory/projects"
import type { ProjectResult } from "@/model/starreach/territory/projects/types"
import { STATIONS } from "@/model/starreach/territory/stations"
import type { DayParams, TerritoryParams } from "@/model/starreach/territory/types"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"

function validate({ state, command }: TerritoryParams): ProjectResult {
	switch (command.kind) {
		case "build-outpost":
			return OUTPOSTS.validate({ state, command })
		case "build-station":
			return STATIONS.validate({ state, command })
		case "colonize":
			return COLONIZATION.validate({ state, command })
	}
}

function apply({ state, command }: TerritoryParams): void {
	switch (command.kind) {
		case "build-outpost":
			return OUTPOSTS.apply({ state, command })
		case "build-station":
			return STATIONS.apply({ state, command })
		case "colonize":
			return COLONIZATION.apply({ state, command })
	}
}

function day({ state }: DayParams): void {
	for (const project of PROJECTS.advance({ state })) {
		if (project.kind === "outpost") OUTPOSTS.complete({ state, project })
		else if (project.kind === "station") STATIONS.complete({ state, project })
		else if (project.kind === "megastructure") MEGASTRUCTURES.complete({ state, project })
		else if (project.kind === "observation") NATIVE_ACTIONS.complete({ state, project }) // M23
		else COLONIZATION.land({ state, project })
	}
}

const registration: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [STATIONS.month, COLONIZATION.month],
	generationSteps: [OUTPOSTS.seed, STATIONS.seed],
}

export const TERRITORY = { registration, validate, apply, day }
