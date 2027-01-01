import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type { SprawlGround } from "@/ui/genesis/renderer/settlement-sprawl/ground/types"
import type { TownGround } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type {
	CampWay,
	Waymark,
} from "@/ui/genesis/renderer/settlement-sprawl/waymarks/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

/** What each province holds and how its people build, which camps go by. */
export interface Country {
	/** As `PROVINCE_STATUS` codes. */
	status: Uint8Array
	styles: readonly SettlementStyle[]
	ways: readonly CampWay[]
}

export interface StatusParams {
	world: SerializedGenesisWorld
	/** The moment of history on show, or null where the world has none. */
	frame: {
		provinceStatus: Uint8Array | null
		provinceNation: Int32Array
	} | null
}

export interface CampLandParams {
	world: SerializedGenesisWorld
	region: number
}

export interface FindCampsParams {
	ground: SprawlGround
	/** What holds each province, as `PROVINCE_STATUS` codes. */
	status: Uint8Array
	/** What already stands in the country, which camps keep away from. */
	waymarks: ReadonlyMap<string, readonly Waymark[]>
}

export interface StatelessParams extends Pick<FindCampsParams, "status"> {
	ground: SprawlGround
}

export interface FenceParams extends StatelessParams {
	/** The ground as it is, before the border is fenced off. */
	open: TownGround
}
