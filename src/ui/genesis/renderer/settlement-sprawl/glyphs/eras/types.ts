import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import type { HouseKind } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

export type Era = "stone" | "ancient" | "traditional" | "industrial" | "modern"

/** What an era builds in place of a style's own drawings; kinds left out keep them. */
export type EraDrawings = Partial<Record<HouseKind, Glyph>>

export interface BuildingParams {
	era: Era
	kind: HouseKind
}
