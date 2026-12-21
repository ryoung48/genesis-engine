import type { SharedRng } from "@/model/shared/random/rng"
import type { HyperlaneGraph } from "@/model/starreach/generation/hyperlanes/types"
import type { SystemAssignment } from "@/model/starreach/generation/systems/types"
import type { SpecialSpawnRow, SystemTemplate } from "@/model/starreach/tables/types"

export type AssignSpecialParams = {
	assignment: SystemAssignment
	graph: HyperlaneGraph
	homes: Int32Array
	templates: ReadonlyMap<string, SystemTemplate>
	poolWeight: number
	rng: SharedRng
}

export type ChanceParams = {
	spawn: SpecialSpawnRow
	poolWeight: number
	systemCount: number
}

export type CountParams = ChanceParams & {
	open: number
	rng: SharedRng
}

export type SpacedParams = {
	graph: HyperlaneGraph
	assignment: SystemAssignment
	system: number
	spaced: ReadonlySet<string>
}
