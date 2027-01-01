import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import { ANCIENT_WONDERS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/wonders/ancient"
import { EASTERN_WONDERS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/wonders/eastern"
import { FABLED_WONDERS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/wonders/fabled"
import { INVENTED_WONDERS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/wonders/invented"
import { TOWERING_WONDERS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/wonders/towering"
import type { WonderKind } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

/** The same whatever the style of the town. */
const GLYPHS: Record<WonderKind, Glyph> = {
	...ANCIENT_WONDERS.glyphs,
	...EASTERN_WONDERS.glyphs,
	...TOWERING_WONDERS.glyphs,
	...INVENTED_WONDERS.glyphs,
	...FABLED_WONDERS.glyphs,
}

export const WONDER_GLYPHS = { glyphs: GLYPHS }
