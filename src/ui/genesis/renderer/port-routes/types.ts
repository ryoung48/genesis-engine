import type {
	SerializedGenesisWorld,
	SerializedNetwork,
} from "@/model/worker-protocol/types"
import type { SettlementSitesWorld } from "@/ui/genesis/shared/settlement-sites/types"

export interface PortRoutesParams {
	world: SettlementSitesWorld &
		Pick<SerializedGenesisWorld, "elevation" | "routes">
	network: SerializedNetwork
}

export interface PortRoutes {
	network: SerializedNetwork
	r_xyz: Float32Array
	elevation: Float32Array
}
