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

const oval = (cx: number, cy: number, rx: number, ry: number): string =>
	`M${cx - rx} ${cy}A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}A${rx} ${ry} 0 0 1 ${cx - rx} ${cy}Z`
const tree = (x: number, y: number, r: number): string =>
	`M${x - r} ${y}Q${x - 1.3 * r} ${y - 1.1 * r} ${x - 0.4 * r} ${y - 1.4 * r}Q${x + 0.2 * r} ${y - 2.1 * r} ${x + 0.7 * r} ${y - 1.3 * r}Q${x + 1.4 * r} ${y - 0.9 * r} ${x + r} ${y}Z`
/** Smoke or steam in three puffs, drifting right from where it rises. */
const smoke = (x: number, y: number): string =>
	`M${x} ${y}q-2 -9 7 -8q2 -8 11 -4q9 -1 7 7`

export const PARTS = {
	wall,
	roof,
	dark,
	line,
	fine,
	stacked,
	oval,
	tree,
	smoke,
}
