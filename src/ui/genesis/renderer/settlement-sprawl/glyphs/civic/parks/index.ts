import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import type { CivicDrawings } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/civic/types"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { box, dome, eaves, peak } = SHAPES
const { wall, roof, line, fine, oval, tree } = PARTS

const cypress = (x: number, y: number): string =>
	`M${x - 4} ${y}Q${x - 6} ${y - 12} ${x} ${y - 25}Q${x + 6} ${y - 12} ${x + 4} ${y}Z`

/** Clipped beds around a fountain, with a row of trees behind. */
const PARTERRE: Glyph = [
	roof([22, 36, 50, 64, 78].map((x) => tree(x, 50, 6)).join("")),
	wall("M3 90L16 50L84 50L97 90Z"),
	roof(
		"M20 55L44 55L42 65L17 65ZM56 55L80 55L83 65L58 65ZM14 74L40 74L37 86L9 86ZM60 74L86 74L91 86L63 86Z",
	),
	wall(oval(50, 72, 9, 5)),
	line("M50 72L50 58M50 58Q44 56 43 64M50 58Q56 56 57 64"),
]
/** A walled garden quartered by water, with a pavilion at its head. */
const QUARTERED: Glyph = [
	wall(box({ x: 38, top: 34, w: 24, base: 52 })),
	roof(dome({ cx: 50, base: 35, r: 15, h: 16 })),
	line("M50 19L50 12M46 52L46 42Q50 37 54 42L54 52"),
	wall("M3 90L16 50L84 50L97 90Z"),
	roof("M46 50L54 50L56 90L44 90Z"),
	line("M9 70L44 70M56 70L91 70"),
	wall(oval(50, 70, 9, 5)),
	roof([27, 73].map((x) => cypress(x, 65)).join("")),
	roof([23, 77].map((x) => cypress(x, 87)).join("")),
]
/** A pond with a humped bridge, a pavilion and a leaning pine. */
const POND: Glyph = [
	wall(box({ x: 62, top: 42, w: 24, base: 62 })),
	roof(eaves({ cx: 74, base: 45, r: 23, h: 20, ridge: 4 })),
	line("M68 48L68 62M80 48L80 62"),
	roof(
		"M8 74Q6 62 26 62Q40 56 56 62Q78 58 92 68Q98 80 80 86Q58 94 40 87Q12 90 8 74Z",
	),
	wall("M26 80Q44 58 64 80L60 84Q44 68 30 84Z"),
	line("M18 64Q24 48 18 34"),
	roof(
		"M4 42Q10 32 20 35Q28 32 32 40Q20 44 4 42ZM8 28Q16 18 28 26Q20 32 8 28Z",
	),
	wall("M70 78Q74 70 80 73Q86 74 86 80Z"),
]
/** Raised beds with channels between them. */
const WATER_PLOTS: Glyph = [
	roof("M3 90L16 48L84 48L97 90Z"),
	wall("M21 53L46 53L45 66L16 66ZM54 53L79 53L84 66L55 66Z"),
	wall("M14 73L44 73L43 86L9 86ZM56 73L86 73L91 86L57 86Z"),
	roof([27, 38, 62, 73].map((x) => tree(x, 61, 4.5)).join("")),
	line("M20 80L36 80M64 80L80 80"),
]
/** Old trees in a ring round a sacred stone. */
const GROVE: Glyph = [
	wall(oval(50, 72, 46, 18)),
	roof([28, 50, 72].map((x) => tree(x, 62, 9)).join("")),
	wall(peak({ cx: 50, base: 80, r: 8, h: 20 })),
	roof(`${tree(14, 76, 9)}${tree(86, 76, 9)}`),
	roof(`${tree(28, 88, 8)}${tree(72, 88, 8)}`),
	fine("M14 76L14 81M86 76L86 81M28 62L28 67M72 62L72 67"),
]
/** Ring within ring of planted terraces, sunk into the ground. */
const SUNKEN_RINGS: Glyph = [
	wall(oval(50, 66, 47, 25)),
	roof(oval(50, 67, 37, 18)),
	wall(oval(50, 68, 27, 12)),
	roof(oval(50, 69, 16, 6)),
	line("M50 91L50 75M44 90L45 75"),
	fine("M12 60L20 62M88 60L80 62M30 46L34 52M70 46L66 52"),
]
/** Small square beds, each within a ridge of earth that holds its water. */
const WAFFLE_BEDS: Glyph = [
	wall("M4 90L16 52L84 52L96 90Z"),
	roof(
		"M22 57L36 57L34 67L19 67ZM43 57L57 57L58 67L42 67ZM64 57L78 57L81 67L66 67ZM16 73L33 73L31 85L12 85ZM41 73L59 73L60 85L40 85ZM67 73L84 73L88 85L69 85Z",
	),
	roof([10, 90].map((x) => tree(x, 56, 6)).join("")),
]

const STYLES: CivicDrawings = {
	yurt: GROVE,
	tibetan: POND,
	andean: SUNKEN_RINGS,
	pueblo: WAFFLE_BEDS,
	gabled: PARTERRE,
	mediterranean: PARTERRE,
	onion: PARTERRE,
	domed: QUARTERED,
	towerhouse: QUARTERED,
	indic: QUARTERED,
	pagoda: POND,
	japanese: POND,
	stilted: WATER_PLOTS,
	pyramid: WATER_PLOTS,
	norse: GROVE,
	lodge: GROVE,
	mudbrick: GROVE,
	thatched: GROVE,
	polynesian: GROVE,
}

export const PARK_GLYPHS = { styles: STYLES }
