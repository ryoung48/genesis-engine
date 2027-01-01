import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { fine } = PARTS

/** Thin smoke that wavers as it climbs and trails away downwind. */
const PLUME: Glyph = [
	{
		path: "M48 91C40 78 55 70 49 58C42 45 60 40 56 28C53 16 66 7 84 6C70 11 62 18 64 27C70 42 53 46 57 57C63 71 49 78 52 91Z",
		fill: "paper",
		width: 2.6,
	},
	fine(
		"M55 76C64 68 58 60 66 52C72 46 68 38 76 33M47 62C39 55 46 48 41 40C38 34 42 29 47 26",
	),
]

export const WAR_GLYPHS = { shared: { plume: PLUME } }
