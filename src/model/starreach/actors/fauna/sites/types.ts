import type { SharedRng } from "@/model/shared/random/rng"
import type { GameState } from "@/model/starreach/state/types"
import type { FaunaTemplateRow } from "@/model/starreach/tables/types"

export type Cluster = {
	x: number
	y: number
}

export type ClusterParams = {
	state: GameState
	rng: SharedRng
}

export type WeightParams = {
	state: GameState
	template: FaunaTemplateRow
	clusters: readonly Cluster[]
	system: number
	placed: ReadonlyMap<string, number>
}

export type ReservedParams = {
	state: GameState
}

export type InClusterParams = {
	state: GameState
	cluster: Cluster
	system: number
}
