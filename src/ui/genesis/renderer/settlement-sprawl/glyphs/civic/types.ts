import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import type { CivicKind } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

/** One public building as each style has it; styles left out never build it. */
export type CivicDrawings = Partial<Record<SettlementStyle, Glyph>> & {
	gabled: Glyph
}

export interface CivicParams {
	kind: CivicKind
	style: SettlementStyle
}
