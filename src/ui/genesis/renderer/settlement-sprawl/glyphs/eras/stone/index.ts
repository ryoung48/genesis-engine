import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import type { EraDrawings } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/types"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { arch, box, cone, dome, hip, taper } = SHAPES
const { wall, roof, line, fine } = PARTS

const ROUND_HUT: Glyph = [
	wall(box({ x: 30, top: 66, w: 40, base: 90 })),
	roof(cone({ cx: 50, base: 70, r: 32, h: 36 })),
	line(arch({ cx: 50, base: 90, r: 7, h: 18 })),
	fine("M46 40L32 66M52 40L48 66M56 44L68 66"),
]
const TENT: Glyph = [
	wall("M20 90L50 40L80 90Z"),
	roof("M50 40L80 90L62 90Z"),
	line("M50 40L42 30M50 40L58 30M38 90L47 68L53 90"),
]
const LONGHOUSE: Glyph = [
	wall(box({ x: 14, top: 70, w: 72, base: 90 })),
	roof("M6 74Q14 46 30 44L70 44Q86 46 94 74Z"),
	line("M44 90L44 78Q50 72 56 78L56 90"),
	fine("M26 50L18 70M40 48L34 70M54 48L52 70M68 48L72 70M78 52L86 70"),
]
const DRYING_RACK: Glyph = [
	line("M16 90L22 52M84 90L78 52M20 58L80 58"),
	roof("M30 58L40 58L35 76Z M46 58L56 58L51 78Z M62 58L72 58L67 76Z"),
]
const HUTS: Glyph = [
	wall(box({ x: 56, top: 68, w: 32, base: 90 })),
	roof(cone({ cx: 72, base: 72, r: 25, h: 30 })),
	wall(box({ x: 12, top: 72, w: 36, base: 90 })),
	roof(cone({ cx: 30, base: 76, r: 28, h: 30 })),
	line(
		`${arch({ cx: 30, base: 90, r: 5, h: 13 })}${arch({ cx: 72, base: 90, r: 5, h: 14 })}`,
	),
]
/** A ring of standing stones stands where later towns put a church. */
const STONES: Glyph = [
	wall("M38 74L36 44Q44 36 52 42L52 74Z"),
	wall("M62 76L64 48Q72 42 78 50L76 76Z"),
	wall("M12 80L14 52Q22 44 28 52L30 80Z"),
	wall("M28 92L26 64Q34 56 42 62L44 92Z"),
	wall("M60 92L58 68Q66 60 74 66L76 92Z"),
	line("M8 92L92 92"),
	fine("M20 60L22 72M34 70L36 84M68 74L68 86M44 50L46 64"),
]
/** An earth mound with a passage grave under it. */
const BARROW: Glyph = [
	wall(dome({ cx: 50, base: 90, r: 44, h: 38 })),
	wall(box({ x: 38, top: 70, w: 24, base: 90 })),
	roof(box({ x: 34, top: 62, w: 32, base: 70 })),
	line("M45 90L45 76L55 76L55 90"),
	fine("M22 72L18 80M32 60L26 70M68 60L76 70M78 74L84 82"),
]
const GREAT_HALL: Glyph = [
	wall(box({ x: 12, top: 62, w: 76, base: 90 })),
	roof(hip({ cx: 50, base: 68, r: 47, h: 40, ridge: 26 })),
	line("M24 28L18 16M24 28L32 18M76 28L68 18M76 28L82 16"),
	line(arch({ cx: 50, base: 90, r: 10, h: 22 })),
	fine("M30 34L16 62M44 30L36 62M58 30L62 62M70 32L84 62"),
]
const WATCHTOWER: Glyph = [
	line("M32 92L40 40M68 92L60 40M36 68L64 68M35 74L62 52M65 74L38 52"),
	wall(box({ x: 30, top: 30, w: 40, base: 40 })),
	roof(cone({ cx: 50, base: 30, r: 26, h: 24 })),
]
const GATE: Glyph = [
	wall(taper({ x: 10, top: 40, w: 18, base: 92, inset: 3 })),
	wall(taper({ x: 72, top: 40, w: 18, base: 92, inset: 3 })),
	line("M28 52L72 52M28 62L72 62M40 52L40 92M50 52L50 92M60 52L60 92"),
	roof("M10 40L19 22L28 40Z M72 40L81 22L90 40Z"),
]
const BONFIRE: Glyph = [
	line("M28 92L72 80M72 92L28 80M50 92L50 82"),
	roof("M50 34Q72 58 64 80L36 80Q30 62 42 52Q44 62 50 60Q44 48 50 34Z"),
]
const DUGOUT: Glyph = [
	wall("M8 72Q50 82 92 72Q82 90 62 90L38 90Q18 90 8 72Z"),
	line("M62 52L40 88M60 50L68 46L66 58Z"),
]
const RAFT: Glyph = [
	wall("M12 78L88 78L82 90L18 90Z"),
	line("M30 78L30 90M48 78L48 90M66 78L66 90M50 78L50 40"),
	roof("M52 44L74 52L52 66Z"),
]

const GLYPHS: EraDrawings = {
	gable: ROUND_HUT,
	gableLeft: TENT,
	long: LONGHOUSE,
	tall: ROUND_HUT,
	terrace: HUTS,
	market: DRYING_RACK,
	arena: STONES,
	church: STONES,
	abbey: BARROW,
	cathedral: STONES,
	keep: GREAT_HALL,
	belfry: WATCHTOWER,
	turret: WATCHTOWER,
	spire: WATCHTOWER,
	gate: GATE,
	windmill: TENT,
	watermill: ROUND_HUT,
	lighthouse: BONFIRE,
	ship: RAFT,
	skiff: DUGOUT,
}

export const STONE_GLYPHS = { glyphs: GLYPHS }
