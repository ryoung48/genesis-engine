import { BRANCH_OFFICE_FOOTPRINT } from "@/model/starreach/branch-offices/footprint"
import { CONDITIONS } from "@/model/starreach/conditions"
import type { ColonyContext } from "@/model/starreach/conditions/types"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { GESTALT } from "@/model/starreach/empire-types/gestalt"
import type { SwapQuery, VariantAmounts, VariantQuery } from "@/model/starreach/economy/job-variants/types"
import { TABLES } from "@/model/starreach/tables"
import { WORLD_DISTRICTS } from "@/model/starreach/worlds/districts"

const SWAP_JOBS = TABLES.economy().jobs.filter((job) => job.swaps.length > 0)
const VARIANT_JOBS = TABLES.economy().jobs.filter((job) => job.triggered.length > 0)

function context({ state, colony }: VariantQuery): ColonyContext {
	const base = EMPIRE_TYPES.context({
		species: state.species[colony.empire]!,
		government: state.governments[colony.empire]!,
		origin: state.empireTypes[colony.empire]!.origin,
	})
	const traditions = state.traditions[colony.empire]
	return CONDITIONS.colony({
		empire: {
			...base,
			techs: state.techs[colony.empire] ?? [],
			traditions: traditions?.marks ?? [],
			ascensionPerks: traditions?.perks ?? [],
			policyFlags: state.policies[colony.empire]?.flags ?? [],
		},
		planetClass: state.worlds.bodies.classId[colony.body]!,
		climate: WORLD_DISTRICTS.climate({ classId: state.worlds.bodies.classId[colony.body]! }),
		buildings: colony.buildings.map((building) => building.id),
		deposits: state.worlds.deposits.deposits[colony.body] ?? [],
		designation: state.sectors.colonies[colony.id]?.designation ?? "",
		holdings: BRANCH_OFFICE_FOOTPRINT.holdings({ state, colony: colony.id }),
		modifiers: (state.sectors.colonies[colony.id]?.modifiers ?? []).map((modifier) => modifier.id),
	})
}

function amounts({ state, colony }: VariantQuery): Map<string, VariantAmounts> {
	const found = new Map<string, VariantAmounts>()
	if (VARIANT_JOBS.length === 0) return found
	const ctx = context({ state, colony })
	for (const job of VARIANT_JOBS) {
		for (const row of job.triggered) {
			if (!CONDITIONS.evaluate({ predicate: row.when, context: ctx })) continue
			const total = found.get(job.id) ?? { produces: {}, upkeep: {}, amenities: 0 }
			for (const [resource, amount] of Object.entries(row.produces)) total.produces[resource] = (total.produces[resource] ?? 0) + amount
			for (const [resource, amount] of Object.entries(row.upkeep)) total.upkeep[resource] = (total.upkeep[resource] ?? 0) + amount
			total.amenities += row.amenities
			found.set(job.id, total)
		}
	}
	return found
}

function swapped({ swaps, context: ctx }: SwapQuery): string | undefined {
	const held = swaps.filter((swap) => CONDITIONS.evaluate({ predicate: swap.when, context: ctx }))
	return held.length === 0 ? undefined : held.reduce((best, swap) => (swap.weight > best.weight ? swap : best)).id
}

function names({ state, colony }: VariantQuery): Map<string, string> {
	const found = new Map<string, string>()
	const ctx = context({ state, colony })
	for (const job of SWAP_JOBS) {
		const name = swapped({ swaps: job.swaps, context: ctx })
		if (name !== undefined) found.set(job.id, name)
	}
	for (const drone of GESTALT.drones({ kind: state.empireTypes[colony.empire]!.kind })) {
		const name = swapped({ swaps: drone.swaps, context: ctx }) ?? drone.id
		for (const job of drone.mirrors) found.set(job, name)
	}
	return found
}

export const JOB_VARIANTS = { amounts, names }
