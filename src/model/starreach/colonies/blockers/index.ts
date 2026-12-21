import type {
	BlockedParams,
	RemoveParams,
} from "@/model/starreach/colonies/blockers/types"
import { DEPOSITS } from "@/model/starreach/generation/deposits"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { Blocker } from "@/model/starreach/tables/types"

const ROWS = new Map<string, Blocker>(
	TABLES.blockers().blockers.map((row) => [row.id, row]),
)

function row(id: string): Blocker | undefined {
	return ROWS.get(id)
}

function blocked({ buildings, blocker }: BlockedParams): boolean {
	const entry = ROWS.get(blocker)!
	return (
		!entry.clearable ||
		buildings.some((building) =>
			entry.clearBlockedByBuildings.includes(building.id),
		)
	)
}

function remove({ state, body, blocker }: RemoveParams): void {
	const deposits = state.worlds.deposits
	const index = deposits.blockers[body]!.indexOf(blocker)
	if (index < 0) return
	deposits.blockers[body]!.splice(index, 1)
	const { createsPops, swapTypes, swapAll, weightedSwap } = ROWS.get(blocker)!
	if (createsPops) {
		const colony = state.colonies.find((entry) => entry.body === body)
		const group =
			colony?.groups.find((entry) => entry.speciesId === colony.empire) ??
			colony?.groups[0]
		if (group) group.count += TABLES.blockers().constants[0].popBulkUnitSize
	}
	deposits.districtSlots[body] = DEPOSITS.slots({
		size: state.worlds.bodies.size[body]!,
		blockers: deposits.blockers[body]!,
	})
	const rng = STATE.rng({ state })
	if (swapTypes.length && !weightedSwap) {
		DEPOSITS.add({ deposits, body, id: rng.choice(swapTypes) })
	} else if (swapAll || swapTypes.length) {
		DEPOSITS.swapIn({ contents: state.worlds, deposits, body, rng, allowed: swapTypes })
	}
}

export const BLOCKERS = { row, blocked, remove }
