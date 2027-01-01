import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { wall, fine, dark } = PARTS

/** A column of smoke that billows as it climbs and leans downwind. */
const PLUME: Glyph = [
	dark("M38 91L43 79L47 86L51 76L55 85L60 80L62 91Z"),
	wall(
		"M45 78Q32 74 38 63Q30 52 43 48Q40 34 55 35Q56 20 70 23Q76 8 89 16Q99 22 92 32Q97 43 83 45Q83 57 70 55Q71 67 60 67Q63 77 55 78Z",
	),
	fine("M47 72Q54 70 52 62M48 55Q58 55 60 46M62 40Q72 42 76 32"),
]

export const WAR_GLYPHS = { shared: { plume: PLUME } }
