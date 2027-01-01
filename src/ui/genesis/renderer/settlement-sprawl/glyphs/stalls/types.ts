import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

/** One drawing for several styles. */
export interface SharedGlyph {
	glyph: Glyph
	styles: readonly SettlementStyle[]
}
