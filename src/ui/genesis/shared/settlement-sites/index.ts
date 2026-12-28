import type { SettlementSitesWorld } from "@/ui/genesis/shared/settlement-sites/types"

const cache = new WeakMap<Int32Array, Float32Array>()

function build({
	mesh,
	settlementRegions = new Int32Array(),
	settlementPortRegions = new Int32Array(),
}: SettlementSitesWorld): Float32Array {
	const { numSides, r_xyz, t_xyz, s_begin_r, s_end_r, s_inner_t, s_outer_t } =
		mesh
	const sites = r_xyz.slice()
	const portOf = new Map<number, number>()
	settlementRegions.forEach((region, province) => {
		const port = settlementPortRegions[province] ?? -1
		if (region >= 0 && port >= 0) portOf.set(region, port)
	})
	for (let side = 0; side < numSides; side++) {
		const region = s_begin_r[side]
		if (portOf.get(region) !== s_end_r[side]) continue
		const inner = s_inner_t[side]
		const outer = s_outer_t[side]
		if (inner < 0 || outer < 0) continue
		for (let axis = 0; axis < 3; axis++)
			sites[3 * region + axis] =
				(t_xyz[3 * inner + axis] + t_xyz[3 * outer + axis]) / 2
	}
	return sites
}

function place<World extends SettlementSitesWorld>(world: World): World {
	const { mesh, settlementPortRegions } = world
	if (!settlementPortRegions) return world
	const r_xyz = cache.get(settlementPortRegions) ?? build(world)
	cache.set(settlementPortRegions, r_xyz)
	return { ...world, mesh: { ...mesh, r_xyz } }
}

export const SETTLEMENT_SITES = { place }
