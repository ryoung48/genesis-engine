import type {
	Glyph,
	GlyphPart,
	HouseGlyph,
} from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const OUTLINE = 6
const DETAIL = 4
const HATCH = 2.8

const wall = (path: string): GlyphPart => ({
	path,
	fill: "paper",
	width: OUTLINE,
})
const roof = (path: string): GlyphPart => ({
	path,
	fill: "roof",
	width: OUTLINE,
})
const dark = (path: string): GlyphPart => ({
	path,
	fill: "ink",
	width: DETAIL,
})
const line = (path: string): GlyphPart => ({
	path,
	fill: "none",
	width: DETAIL,
})
const fine = (path: string): GlyphPart => ({ path, fill: "none", width: HATCH })

const stacked = ({ walls, roof: top, details, hatch }: HouseGlyph): Glyph =>
	[wall(walls), roof(top), line(details), fine(hatch)].filter(
		({ path }) => path,
	)

export const PARTS = { wall, roof, dark, line, fine, stacked }
