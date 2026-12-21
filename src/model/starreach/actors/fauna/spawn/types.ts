import type { GameState } from "@/model/starreach/state/types"
import type { FaunaFleetRow, FaunaMixRow, FaunaTemplateRow } from "@/model/starreach/tables/types"

export type FleetParams = {
	state: GameState
	system: number
	row: FaunaFleetRow
}

export type MixParams = {
	state: GameState
	system: number
	country: string
	mix: FaunaMixRow[]
	wanders: boolean
}

export type TemplateParams = {
	state: GameState
	system: number
	template: FaunaTemplateRow
}
