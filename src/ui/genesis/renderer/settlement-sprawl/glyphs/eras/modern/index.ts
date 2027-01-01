import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { SHIPYARD_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/civic/shipyards"
import type { EraDrawings } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/types"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { box, dome, taper } = SHAPES
const { wall, roof, line, fine } = PARTS

/** Rows of windows between two sides. */
const bands = (x: number, w: number, ys: number[]): string =>
	ys.map((y) => `M${x} ${y}L${x + w} ${y}`).join("")

const HOUSE: Glyph = [
	wall(box({ x: 18, top: 64, w: 64, base: 90 })),
	roof("M14 64L34 48L66 48L86 64Z"),
	line("M28 90L28 74L40 74L40 90M50 72L72 72L72 82L50 82Z"),
]
const FLATS: Glyph = [
	wall(box({ x: 16, top: 48, w: 68, base: 90 })),
	roof(box({ x: 16, top: 42, w: 68, base: 48 })),
	line(`${bands(24, 52, [58, 68, 78])}M45 90L45 82L55 82L55 90`),
]
const SLAB: Glyph = [
	wall(box({ x: 6, top: 52, w: 88, base: 90 })),
	roof(box({ x: 30, top: 44, w: 20, base: 52 })),
	line(`${bands(12, 76, [62, 72])}M34 52L34 90M64 52L64 90`),
]
const TOWER_BLOCK: Glyph = [
	wall(box({ x: 34, top: 16, w: 32, base: 90 })),
	roof(box({ x: 42, top: 9, w: 16, base: 16 })),
	line(bands(39, 22, [26, 36, 46, 56, 66, 76])),
]
const SKYSCRAPER: Glyph = [
	wall(box({ x: 14, top: 58, w: 30, base: 90 })),
	wall("M38 90L38 28L46 28L46 16L62 16L62 28L70 28L70 90Z"),
	roof("M70 90L70 40L86 48L86 90Z"),
	line(
		`M54 16L54 4${bands(43, 22, [36, 46, 56, 66, 76])}${bands(19, 14, [68, 78])}`,
	),
]
const HALL: Glyph = [
	roof(dome({ cx: 50, base: 60, r: 44, h: 26 })),
	wall(box({ x: 8, top: 60, w: 84, base: 90 })),
	line(
		`M8 68L92 68${[20, 32, 44, 56, 68, 80].map((x) => `M${x} 68L${x} 90`).join("")}`,
	),
]
const TURBINE: Glyph = [
	wall(taper({ x: 45, top: 34, w: 10, base: 92, inset: 3 })),
	line("M50 34L50 4M50 34L24 50M50 34L76 50"),
	wall("M50 30a4 4 0 1 1 -0.1 0Z"),
]
const PLANT: Glyph = [
	wall("M12 90Q24 62 18 40L42 40Q36 62 48 90Z"),
	wall(box({ x: 52, top: 66, w: 38, base: 90 })),
	roof(box({ x: 52, top: 60, w: 38, base: 66 })),
	line("M60 74L60 82M71 74L71 82M82 74L82 82"),
	fine("M22 38q-3 -10 7 -10q4 -9 13 -4q10 0 7 8"),
]
const LIGHTHOUSE: Glyph = [
	wall(taper({ x: 40, top: 26, w: 20, base: 92, inset: 4 })),
	roof(box({ x: 38, top: 16, w: 24, base: 26 })),
	line("M50 16L50 6M66 20L82 16M34 20L18 16"),
]
const CONTAINER_SHIP: Glyph = [
	wall("M76 66L76 38L90 38L90 66Z"),
	roof(box({ x: 14, top: 54, w: 58, base: 66 })),
	wall(box({ x: 22, top: 42, w: 44, base: 54 })),
	wall("M2 66L96 66L90 88L14 88Z"),
	line(
		`${[28, 44, 58].map((x) => `M${x} 54L${x} 66`).join("")}M36 42L36 54M52 42L52 54M83 38L83 28`,
	),
]
const MOTORBOAT: Glyph = [
	wall("M34 74L46 60L66 60L70 74Z"),
	wall("M8 72L92 76L80 90L26 90Z"),
	line("M52 60L52 44M4 92L20 92M2 82L14 84"),
]

const GLYPHS: EraDrawings = {
	gable: HOUSE,
	gableLeft: HOUSE,
	long: FLATS,
	tall: TOWER_BLOCK,
	terrace: SLAB,
	market: HALL,
	belfry: SKYSCRAPER,
	windmill: TURBINE,
	watermill: PLANT,
	lighthouse: LIGHTHOUSE,
	shipyard: SHIPYARD_GLYPHS.modern,
	ship: CONTAINER_SHIP,
	skiff: MOTORBOAT,
}

export const MODERN_GLYPHS = { glyphs: GLYPHS }
