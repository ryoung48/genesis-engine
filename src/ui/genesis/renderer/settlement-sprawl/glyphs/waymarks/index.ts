import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import { TRIBAL_CAMP_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/waymarks/camps"
import { ROADSIDE_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/waymarks/roadside"
import { RUIN_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/waymarks/ruins"
import { SHIPWRECK_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/waymarks/shipwrecks"
import { STONE_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/waymarks/stones"
import { TOWER_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/waymarks/towers"
import { WORKING_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/waymarks/workings"
import type { WaymarkKind } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

/** What stands alone in the country, on the line at 90. All but the towers look the same everywhere. */
const SHARED: Record<WaymarkKind, Glyph> = {
	...WORKING_GLYPHS.glyphs,
	...ROADSIDE_GLYPHS.glyphs,
	...STONE_GLYPHS.glyphs,
	...TOWER_GLYPHS.glyphs,
	...TRIBAL_CAMP_GLYPHS.glyphs,
	...RUIN_GLYPHS.glyphs,
	...SHIPWRECK_GLYPHS.glyphs,
}

export const WAYMARK_GLYPHS = {
	shared: SHARED,
	watchtowers: TOWER_GLYPHS.watchtowers,
	lookouts: TOWER_GLYPHS.lookouts,
}
