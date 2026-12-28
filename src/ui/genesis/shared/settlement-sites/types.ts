import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export type SettlementSitesWorld = Pick<
	SerializedGenesisWorld,
	"settlementRegions" | "settlementPortRegions"
> & {
	mesh: Pick<
		SerializedGenesisWorld["mesh"],
		| "numSides"
		| "r_xyz"
		| "t_xyz"
		| "s_begin_r"
		| "s_end_r"
		| "s_inner_t"
		| "s_outer_t"
	>
}
