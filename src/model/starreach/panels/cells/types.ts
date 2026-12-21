import type { GameState } from "@/model/starreach/state/types"
import type { ExplainRequest } from "@/model/starreach/explain/types"
import type { PanelCell, PanelParams, PanelRow, PanelSection } from "@/model/starreach/panels/types"

export type ExplainedParams = {
	text: string
	request: ExplainRequest
}

export type RowParams = {
	cells: readonly (PanelCell | string | number)[]
}

export type SectionParams = {
	heading: string
	columns: string[]
	rows: PanelRow[]
}

export type PairsParams = {
	heading: string
	pairs: readonly (readonly [string, PanelCell | string | number])[]
}

export type ViewParams = {
	params: PanelParams
	title: string
	sections: PanelSection[]
}

export type DateParams = {
	day: number
}

export type NameParams = {
	state: GameState
	empire: number
}
