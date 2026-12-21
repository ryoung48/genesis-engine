import { MEGASTRUCTURE_SITES } from "@/model/starreach/megastructures/sites"
import type { StateRef } from "@/model/starreach/megastructures/ruins/types"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"

const RUIN_TARGET_STAR = "star"
const NO_OWNER = -1
const STAGES = new Map(TABLES.megastructures().megastructureStages.map((row) => [row.id, row]))

function place({ state }: StateRef): void {
	const rows = new Map(TABLES.specialSystems().templates.map((row) => [row.id, row]))
	const { systems } = state.worlds
	for (let system = 0; system < systems.count; system++) {
		const row = rows.get(systems.template[system]!)
		if (row === undefined) continue
		const planets = MEGASTRUCTURE_SITES.planetsOf({ state, system })
		const star = MEGASTRUCTURE_SITES.starOf({ state, system })
		for (const ruin of row.ruins) {
			const body = ruin.target === "" || ruin.target === RUIN_TARGET_STAR ? star : (planets[0] ?? star)
			const { megastructures } = state
			megastructures.sites.push({ id: megastructures.nextSite++, empire: NO_OWNER, family: STAGES.get(ruin.stage)!.family, stage: ruin.stage, target: "", system, body, ship: -1, remaining: 0 })
		}
	}
}

const registration: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [],
	generationSteps: [place],
}

export const MEGASTRUCTURE_RUINS = { registration }
