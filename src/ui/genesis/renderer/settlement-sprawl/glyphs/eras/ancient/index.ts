import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { BATHHOUSE_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/civic/bathhouses"
import { THEATRE_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/civic/theatres"
import { UNIVERSITY_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/civic/universities"
import type { EraDrawings } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/types"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { battlement, box, taper } = SHAPES
const { wall, roof, line, fine } = PARTS

const columns = (xs: number[], top: number, base: number): string =>
	xs.map((x) => `M${x} ${top}L${x} ${base}`).join("")

const TEMPLE: Glyph = [
	wall(box({ x: 12, top: 82, w: 76, base: 90 })),
	wall(box({ x: 18, top: 52, w: 64, base: 82 })),
	roof("M12 52L50 30L88 52Z"),
	line(`${columns([26, 38, 50, 62, 74], 56, 80)}M16 58L84 58`),
]
const STEPPED_TEMPLE: Glyph = [
	wall(taper({ x: 5, top: 68, w: 90, base: 90, inset: 7 })),
	wall(taper({ x: 18, top: 48, w: 64, base: 68, inset: 6 })),
	wall(box({ x: 33, top: 28, w: 34, base: 48 })),
	roof("M28 28L50 14L72 28Z"),
	line(
		`M43 90L46 48M57 90L54 48M45 78L55 78M46 66L54 66${columns([41, 50, 59], 32, 47)}`,
	),
]
const PALACE: Glyph = [
	wall(box({ x: 28, top: 36, w: 44, base: 62 })),
	roof("M24 36L50 22L76 36Z"),
	wall(box({ x: 8, top: 62, w: 84, base: 90 })),
	roof(box({ x: 5, top: 54, w: 90, base: 62 })),
	line(
		`${columns([18, 30, 42, 58, 70, 82], 66, 90)}${columns([36, 50, 64], 42, 54)}`,
	),
]
const OBELISK: Glyph = [
	wall(box({ x: 32, top: 82, w: 36, base: 92 })),
	wall("M41 82L44 22L50 10L56 22L59 82Z"),
	line("M44 22L56 22"),
	fine("M52 28L54 76"),
]
const MARKET: Glyph = [
	wall(box({ x: 10, top: 64, w: 80, base: 90 })),
	roof("M6 64L16 48L84 48L94 64Z"),
	line(columns([18, 32, 46, 60, 74, 82], 68, 90)),
]
const GATE: Glyph = [
	wall(battlement({ x: 8, top: 34, w: 26, base: 92, teeth: 3, tooth: 6 })),
	wall(battlement({ x: 66, top: 34, w: 26, base: 92, teeth: 3, tooth: 6 })),
	wall(box({ x: 34, top: 48, w: 32, base: 92 })),
	line("M40 92L40 72Q50 58 60 72L60 92M21 48L21 58M79 48L79 58"),
]
const BEACON: Glyph = [
	wall(taper({ x: 30, top: 50, w: 40, base: 92, inset: 5 })),
	wall(box({ x: 39, top: 32, w: 22, base: 50 })),
	roof("M50 10Q62 22 56 32L44 32Q38 22 50 10Z"),
	line("M44 92L44 78L56 78L56 92M50 38L50 44"),
]
/** A galley with a square sail, a ram and a bank of oars. */
const GALLEY: Glyph = [
	line("M48 16L48 74"),
	roof("M24 22L72 22Q78 38 72 54Q50 48 24 54Q30 38 24 22Z"),
	wall(
		"M4 70L16 76L82 76Q90 74 90 58Q98 60 96 70L90 88L18 88Q12 84 4 88L10 78Z",
	),
	line("M26 82L18 97M38 82L30 97M50 82L42 97M62 82L54 97M74 82L66 97"),
	fine("M38 24Q42 38 38 50M60 24Q64 38 60 50"),
]

const GLYPHS: EraDrawings = {
	market: MARKET,
	church: TEMPLE,
	abbey: TEMPLE,
	cathedral: STEPPED_TEMPLE,
	keep: PALACE,
	belfry: OBELISK,
	gate: GATE,
	lighthouse: BEACON,
	theatre: THEATRE_GLYPHS.ancient,
	bathhouse: BATHHOUSE_GLYPHS.ancient,
	university: UNIVERSITY_GLYPHS.ancient,
	ship: GALLEY,
}

export const ANCIENT_GLYPHS = { glyphs: GLYPHS }
