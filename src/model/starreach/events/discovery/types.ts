import type { SharedRng } from "@/model/shared/random/rng"
import type {
	BodyRollParams,
	OpenSiteParams,
} from "@/model/starreach/events/spawn/types"
import type { ChainRef } from "@/model/starreach/events/types"
import type { DiscoveryEntry, StoryOp } from "@/model/starreach/tables/types"

export type GenerateParams = OpenSiteParams & Pick<ChainRef, "chain">
export type FinishParams = ChainRef & { rng: SharedRng }
export type ClaimParams = Pick<BodyRollParams, "state" | "empire"> & {
	entry: DiscoveryEntry
}
export type PayoutParams = FinishParams & { ops: StoryOp[] }
