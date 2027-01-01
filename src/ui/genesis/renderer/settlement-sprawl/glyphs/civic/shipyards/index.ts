import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import type { CivicDrawings } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/civic/types"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { arch, box, cone, hip, taper } = SHAPES
const { wall, roof, line, fine, oval } = PARTS

const uprights = (xs: number[], top: number, base: number): string =>
	xs.map((x) => `M${x} ${top}L${x} ${base}`).join("")

/** A ship in frame on the stocks, half planked, under a hoist. */
const SHIP_IN_FRAME: Glyph = [
	line("M34 86L52 8L70 86M52 8L52 34M44 42L60 42"),
	line(
		"M16 62Q12 50 15 40M26 68Q21 52 24 42M37 71Q33 54 35 45M49 72Q47 56 48 46M61 71Q62 54 61 45M72 68Q76 52 74 41M82 62Q88 48 86 36M14 46Q50 58 88 42",
	),
	wall("M7 58Q48 72 92 52L84 76Q50 86 18 78Z"),
	line(
		"M11 66Q50 79 88 62M20 79L14 90M36 82L32 90M52 83L52 90M68 81L72 90M82 77L88 90M10 90L92 90",
	),
]
/** Covered slips side by side, with a prow at each door. */
const SHIP_SHEDS: Glyph = [
	...[20, 50, 80].flatMap((cx) => [
		wall(box({ x: cx - 15, top: 50, w: 30, base: 88 })),
		roof(cone({ cx, base: 52, r: 18, h: 22 })),
		roof(arch({ cx, base: 88, r: 10, h: 28 })),
	]),
	...[20, 50, 80].map((cx) =>
		wall(
			`M${cx - 7} 76Q${cx} 72 ${cx + 7} 76Q${cx + 6} 88 ${cx} 92Q${cx - 6} 88 ${cx - 7} 76Z`,
		),
	),
	line(`${uprights([20, 50, 80], 68, 92)}M20 40L20 45M50 40L50 45M80 40L80 45`),
]
/** A long ship on props before its boathouse. */
const LONGSHIP_YARD: Glyph = [
	wall(box({ x: 30, top: 44, w: 40, base: 64 })),
	roof(hip({ cx: 50, base: 48, r: 30, h: 26, ridge: 20 })),
	line("M43 64L43 52L57 52L57 64"),
	line(
		"M22 68L21 54M32 73L31 58M42 75L42 60M52 75L52 60M62 74L63 59M72 71L74 56M20 58Q50 66 76 58",
	),
	wall(
		"M6 34Q12 32 12 40Q14 62 30 68Q50 73 70 68Q86 62 88 40Q88 32 94 34Q98 62 82 76Q50 88 18 76Q2 62 6 34Z",
	),
	line("M12 62Q50 88 88 62M24 79L20 90M42 83L40 90M58 83L60 90M76 79L80 90"),
]
/** A square-ended hull on blocks, caged in bamboo. */
const JUNK_YARD: Glyph = [
	line(`${uprights([12, 30, 48, 66, 86], 22, 90)}M8 32L92 32M8 50L92 50`),
	wall("M6 48L24 58L70 58L72 44L94 40L88 78L20 80Z"),
	line(
		"M34 58L36 80M50 58L51 80M66 58L67 79M14 64L91 60M17 72L89 69M74 50L92 47M24 80L22 90M44 80L44 90M62 80L62 90M82 79L84 90",
	),
]
/** A raking hull on props, beside an awning for the carpenters. */
const DHOW_YARD: Glyph = [
	line("M62 52L62 20M92 50L92 20"),
	roof("M56 30L68 16L98 16L98 30Z"),
	line(
		"M34 74Q28 58 30 48M46 76Q42 60 43 50M58 76Q57 60 57 51M70 74Q73 60 71 50M22 46Q50 60 80 48",
	),
	wall("M3 40L10 40Q28 66 50 66Q72 66 88 52L90 76Q50 86 30 82Q14 72 3 40Z"),
	line("M14 56Q40 78 89 64M34 83L28 90M52 83L52 90M70 81L74 90M86 77L90 90"),
]
/** Hollowed trunks on rollers under an open roof. */
const CANOE_SHED: Glyph = [
	line("M18 50L18 84M82 50L82 84M50 40L50 62"),
	roof(hip({ cx: 50, base: 54, r: 46, h: 36, ridge: 25 })),
	fine("M34 22L22 50M50 20L50 52M66 22L78 50"),
	wall("M8 62Q50 74 92 62Q84 78 66 78L34 78Q16 78 8 62Z"),
	wall("M2 76Q46 88 88 76Q80 92 60 92L28 92Q10 92 2 76Z"),
	line("M14 70Q50 80 86 70M10 84Q46 94 80 84"),
	wall(oval(94, 87, 4, 4)),
]
/** An iron hull between lattice cranes. */
const IRON_SLIP: Glyph = [
	line(
		"M14 90L14 14M26 90L26 14M14 14L26 28L14 42L26 56M4 14L52 14M74 90L74 22M86 90L86 22M86 22L74 36L86 50M52 22L96 22M44 14L44 34M60 22L60 38",
	),
	wall("M4 52L96 46L86 84L18 84Z"),
	roof("M14 84L10 70L90 68L86 84Z"),
	line(
		`${uprights([30, 46, 62, 78], 51, 69)}M24 84L24 90M42 84L42 90M60 84L60 90M78 84L78 90`,
	),
]
/** A hull in dry dock under a great gantry. */
const GANTRY_DOCK: Glyph = [
	wall(box({ x: 30, top: 50, w: 50, base: 80 })),
	wall("M16 60L90 60L84 84L26 84Z"),
	roof("M24 76L87 76L84 84L26 84Z"),
	line(uprights([44, 58, 72], 60, 76)),
	wall(taper({ x: 6, top: 20, w: 12, base: 90, inset: 2 })),
	wall(taper({ x: 84, top: 20, w: 10, base: 90, inset: 2 })),
	roof(box({ x: 2, top: 12, w: 96, base: 22 })),
	line("M40 22L40 42M60 22L60 42M36 42L64 42"),
]
/** Boats of bundled reeds, one standing to dry beside another being bound. */
const REED_YARD: Glyph = [
	line("M6 84L20 40L34 84M20 40L20 30"),
	wall("M60 62Q52 30 66 6Q76 34 78 62Z"),
	line("M61 48L76 48M61 34L74 34M64 20L71 20"),
	wall(
		"M4 52Q12 54 18 64Q50 76 82 64Q88 54 96 52Q94 76 78 86L22 86Q6 76 4 52Z",
	),
	line("M26 68L24 86M42 71L41 86M58 71L59 86M74 68L76 86M10 66Q50 88 90 66"),
]

const STYLES: CivicDrawings = {
	yurt: SHIP_IN_FRAME,
	tibetan: JUNK_YARD,
	andean: REED_YARD,
	pueblo: CANOE_SHED,
	gabled: SHIP_IN_FRAME,
	onion: SHIP_IN_FRAME,
	mediterranean: SHIP_SHEDS,
	norse: LONGSHIP_YARD,
	pagoda: JUNK_YARD,
	japanese: JUNK_YARD,
	stilted: JUNK_YARD,
	domed: DHOW_YARD,
	towerhouse: DHOW_YARD,
	indic: DHOW_YARD,
	mudbrick: DHOW_YARD,
	thatched: CANOE_SHED,
	polynesian: CANOE_SHED,
	lodge: CANOE_SHED,
	pyramid: CANOE_SHED,
}

export const SHIPYARD_GLYPHS = {
	styles: STYLES,
	industrial: IRON_SLIP,
	modern: GANTRY_DOCK,
}
