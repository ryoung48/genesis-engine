import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import type { DowntownKind } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

const { box } = SHAPES
const { wall, roof, line } = PARTS

/** A tower that steps in twice and ends in a long mast. */
const SETBACK: Glyph = [
	wall(
		"M30 90L30 46L37 46L37 28L43 28L43 16L57 16L57 28L63 28L63 46L70 46L70 90Z",
	),
	line(
		"M50 16L50 2M43 34L43 86M50 22L50 86M57 34L57 86M36 52L36 86M64 52L64 86",
	),
]
/** A slab of glass with a slanting crown. */
const SLANTED: Glyph = [
	wall("M32 90L32 26L66 8L66 90Z"),
	roof("M66 8L76 20L76 90L66 90Z"),
	line("M32 38L66 26M32 52L66 42M32 66L66 58M32 78L66 74"),
]
const NEEDLE: Glyph = [
	wall("M38 90Q40 40 50 14Q60 40 62 90Z"),
	roof(box({ x: 40, top: 40, w: 20, base: 47 })),
	line("M50 14L50 2M50 52L50 86M43 66L57 66M41 78L59 78"),
]

const GLYPHS: Record<DowntownKind, Glyph> = {
	setback: SETBACK,
	slanted: SLANTED,
	needle: NEEDLE,
}

export const DOWNTOWN_GLYPHS = { glyphs: GLYPHS }
