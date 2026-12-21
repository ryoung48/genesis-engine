import { BIO_SET } from "@/model/starreach/bio-ships/set"
import type { AuraParams, FamilyParams, FractionParams, KindParams, ShipParams } from "@/model/starreach/bio-ships/types"
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { CONDITIONS } from "@/model/starreach/conditions"
import { DESIGNER } from "@/model/starreach/designs"
import { COMPONENTS } from "@/model/starreach/designs/components"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { OFFSPRING } from "@/model/starreach/offspring"
import { TABLES } from "@/model/starreach/tables"
import type { HullId } from "@/model/starreach/tables/types"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const CONSTANTS = TABLES.bioShips().constants[0]
const BIO_HULLS = COMPONENTS.hulls.filter((row) => row.family === "bio")
const GROWN = new Set<HullId>(BIO_HULLS.map((row) => row.grownInto).filter((id): id is HullId => id !== ""))
const STAGE_ONE: readonly HullId[] = BIO_HULLS.filter((row) => row.growthRequired > 0 && !GROWN.has(row.id)).sort((a, b) => b.navalSize - a.navalSize).map((row) => row.id)

function stages({ kind }: FamilyParams): HullId[] {
	const found: HullId[] = []
	for (let id: HullId | "" = kind; id !== ""; id = COMPONENTS.hull({ id }).grownInto) found.push(id)
	return found
}

function fraction({ kind, context }: FractionParams): number {
	return stages({ kind }).reduce((sum, id) => sum + CONDITIONS.weight({ weight: COMPONENTS.hull({ id }).aiFraction, context }), 0)
}

function owned({ state, empire, kind }: KindParams): number {
	const family = new Set(stages({ kind }))
	let count = 0
	for (const fleet of state.fleets.fleets) {
		if (fleet.empire === empire) count += fleet.ships.filter((ship) => family.has(ship.kind as HullId)).length
	}
	return count
}

function auraOf({ state, empire, fleet }: AuraParams): number {
	let best = 0
	for (const ship of fleet.ships) {
		if (!SHIPS.isCivilian(ship.kind)) best = Math.max(best, state.designs[empire]!.designs[ship.design]!.stats.growthAura)
	}
	return best
} // M36 friendly_aura growth_aura: auras of one id do not stack and the ship carrying it is read as reaching its own fleet (system_wide = no, 000_documentation.txt:93)

function grow({ state, empire, ship, aura }: ShipParams): boolean {
	if (SHIPS.isCivilian(ship.kind)) return false
	const hull = COMPONENTS.hull({ id: ship.kind as HullId })
	if (hull.growthRequired === 0) return false
	ship.growth += CONSTANTS.monthlyProgress + state.designs[empire]!.designs[ship.design]!.stats.growth + aura
	if (ship.growth < hull.growthRequired) return false
	const next = COMPONENTS.hull({ id: hull.grownInto as HullId })
	const offspring = state.designs[empire]!.designs[ship.design]!.stats.offspring
	const open = PREREQUISITES.met({ state, empire, techs: next.prerequisites })
	const design = open && offspring ? state.designs[empire]!.designs[OFFSPRING.design({ state, empire, hull: next.id })] : open ? DESIGNER.current({ state, empire, hull: next.id }) : undefined
	const stock = state.stockpiles[empire]!.resources
	if (design === undefined || stock.alloys < hull.upgradeAlloys) {
		ship.growth = hull.growthRequired
		return false
	}
	stock.alloys -= hull.upgradeAlloys
	DESIGNER.issue({ state, empire, design: design.id })
	SHIPS.reform({ state, empire, ship, kind: next.id, design: design.id })
	return true
}

function monthly({ state }: StepParams): void {
	for (let empire = 0; empire < state.species.length; empire++) {
		if (!BIO_SET.uses({ state, empire })) continue
		let grown = false
		for (const fleet of state.fleets.fleets) {
			if (fleet.empire !== empire) continue
			const aura = auraOf({ state, empire, fleet })
			for (const ship of fleet.ships) grown = grow({ state, empire, ship, aura }) || grown
		}
		if (grown) SHIPS.refreshUpkeep({ state, empire })
	}
}

const registration: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [monthly],
	generationSteps: [],
}

export const BIO_SHIPS = { STAGE_ONE, registration, fraction, owned }
