import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import type { WaymarkKind } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const { arch, battlement, box, cone, dome, eaves, taper } = SHAPES
const { wall, roof, line, fine, dark } = PARTS

const FLAME = "M50 19Q41 13 50 2Q59 13 50 19Z"
const BASKET = line("M42 18L45 27L55 27L58 18Z")

const STONE_TOWER: Glyph = [
	wall(taper({ x: 34, top: 40, w: 32, base: 90, inset: 3 })),
	wall(battlement({ x: 31, top: 28, w: 38, base: 44, teeth: 4, tooth: 6 })),
	BASKET,
	line(`${FLAME}M50 54L50 62M44 90L44 76L55 76L55 90`),
	fine("M60 48L62 88M56 48L57 70"),
]
const TIMBER_TOWER: Glyph = [
	line(
		"M34 52L26 90M66 52L74 90M31 66L69 66M29 78L71 78M33 56L72 88M67 56L28 88",
	),
	wall(box({ x: 28, top: 38, w: 44, base: 52 })),
	line("M36 24L36 38M64 24L64 38M39 38L39 52M50 38L50 52M61 38L61 52"),
	roof(cone({ cx: 50, base: 25, r: 30, h: 19 })),
]
const BEACON_TOWER: Glyph = [
	wall(taper({ x: 22, top: 46, w: 56, base: 90, inset: 8 })),
	wall(battlement({ x: 27, top: 37, w: 46, base: 48, teeth: 5, tooth: 5 })),
	wall(box({ x: 38, top: 24, w: 24, base: 41 })),
	roof(eaves({ cx: 50, base: 27, r: 25, h: 18, ridge: 9 })),
	line("M43 90L43 75L56 75L56 90M28 62L72 62"),
	fine("M66 52L70 86M61 66L63 88"),
]
const MUD_TOWER: Glyph = [
	wall(taper({ x: 28, top: 30, w: 44, base: 90, inset: 9 })),
	line(
		"M34 40L27 40M66 40L73 40M32 54L25 54M68 54L75 54M50 42L50 51M44 90L44 76L55 76L55 90",
	),
	BASKET,
	line(FLAME),
	fine("M60 36L66 88"),
]
const DOMED_TOWER: Glyph = [
	wall(taper({ x: 33, top: 38, w: 34, base: 90, inset: 4 })),
	wall(box({ x: 32, top: 32, w: 36, base: 41 })),
	line("M39 32L39 22M61 32L61 22"),
	roof(dome({ cx: 50, base: 23, r: 16, h: 14 })),
	line(`M50 9L50 3M50 50L50 59${arch({ cx: 50, base: 90, r: 5, h: 15 })}`),
	fine("M59 46L62 88"),
]
const BANDED_TOWER: Glyph = [
	wall(taper({ x: 26, top: 28, w: 48, base: 90, inset: 8 })),
	roof(box({ x: 31, top: 21, w: 38, base: 33 })),
	line(
		"M50 21L50 4L64 9L50 14M44 44L56 44M43 58L57 58M44 90L44 76L55 76L55 90",
	),
	fine("M61 38L67 88"),
]

const WATCHTOWERS: Record<SettlementStyle, Glyph> = {
	gabled: STONE_TOWER,
	mediterranean: STONE_TOWER,
	onion: TIMBER_TOWER,
	domed: DOMED_TOWER,
	mudbrick: MUD_TOWER,
	thatched: TIMBER_TOWER,
	pagoda: BEACON_TOWER,
	indic: DOMED_TOWER,
	stilted: TIMBER_TOWER,
	yurt: MUD_TOWER,
	pyramid: STONE_TOWER,
	lodge: TIMBER_TOWER,
	norse: TIMBER_TOWER,
	japanese: BEACON_TOWER,
	tibetan: BANDED_TOWER,
	polynesian: TIMBER_TOWER,
}

/** What stands alone in the country, on the line at 90. All but the watchtowers look the same everywhere. */
const SHARED: Record<WaymarkKind, Glyph> = {
	watchtower: STONE_TOWER,
	knoll: [
		wall("M3 92Q16 74 34 69Q50 65 66 69Q84 74 97 92Z"),
		fine("M70 74L82 88M78 76L90 90M62 74L72 88M20 84L26 80M34 78L40 75"),
	],
	mine: [
		wall("M4 90L12 72L22 66L28 48L40 40L49 22L60 31L68 46L80 54L86 72L96 90Z"),
		roof("M49 22L60 31L68 46L80 54L86 72L96 90L79 90L73 70L64 60L58 42Z"),
		line("M28 48L33 58M40 40L44 50M22 66L27 74"),
		dark(arch({ cx: 46, base: 90, r: 12, h: 26 })),
		line("M32 90L32 64L60 64L60 90M29 64L63 64"),
	],
	winch: [
		line("M26 90L42 42L58 90M42 42L78 90M32 74L52 74M34 66L64 72"),
		roof("M30 46L42 30L54 46Z"),
		wall("M42 60a9 9 0 1 1 -0.1 0Z"),
		line("M42 51L42 88"),
	],
	quarry: [
		wall("M3 90L10 67L19 60L25 43L40 36L53 24L66 31L75 45L86 53L90 71L98 90Z"),
		roof(
			"M20 90L22 73L32 73L34 59L44 59L46 46L65 46L66 59L75 59L76 73L84 73L86 90Z",
		),
		line("M32 73L76 73M44 59L66 59"),
		fine(
			"M40 73L40 88M54 73L54 84M68 73L68 88M50 59L50 70M60 59L60 70M55 46L55 56M12 80L17 71M21 60L26 54M85 60L89 72M70 36L77 50",
		),
	],
	blocks: [
		wall("M12 90L12 70L42 70L42 90Z M46 90L46 72L72 72L72 90Z"),
		wall("M26 70L26 52L56 52L56 70Z"),
		roof(
			"M42 70L50 64L50 84L42 90Z M72 72L80 66L80 84L72 90Z M56 52L64 46L64 64L56 70Z",
		),
		line("M26 52L34 46L64 46M46 72L54 66L80 66"),
	],
	crane: [
		line("M24 90L56 90M28 90L40 62L52 90M40 90L40 26M34 50L84 20M40 40L62 33"),
		wall("M30 76a10 10 0 1 1 -0.1 0Z"),
		line("M84 20L84 56M40 26L84 20"),
		wall(box({ x: 75, top: 56, w: 18, base: 70 })),
	],
	signpost: [
		line("M40 90L40 34M34 40L78 40M40 52L52 40"),
		wall(box({ x: 52, top: 46, w: 24, base: 64 })),
		line("M56 40L56 46M72 40L72 46M58 55L70 55"),
	],
	wagon: [
		roof("M18 70Q14 44 30 42L68 42Q82 44 78 70Z"),
		line("M36 43Q30 56 34 70M58 42Q64 56 62 70"),
		wall(box({ x: 14, top: 68, w: 68, base: 78 })),
		wall("M30 70a10 10 0 1 1 -0.1 0ZM66 70a10 10 0 1 1 -0.1 0Z"),
		line("M30 72L30 88M22 80L38 80M66 72L66 88M58 80L74 80M82 74L97 80"),
	],
	caravanserai: [
		wall(battlement({ x: 16, top: 40, w: 68, base: 62, teeth: 9, tooth: 4 })),
		wall(box({ x: 6, top: 58, w: 88, base: 90 })),
		wall(battlement({ x: 2, top: 46, w: 14, base: 90, teeth: 2, tooth: 5 })),
		wall(battlement({ x: 84, top: 46, w: 14, base: 90, teeth: 2, tooth: 5 })),
		wall(box({ x: 37, top: 46, w: 26, base: 90 })),
		dark(arch({ cx: 50, base: 90, r: 8, h: 27 })),
		line(
			[24, 32, 68, 76]
				.map((cx) => arch({ cx, base: 84, r: 2.6, h: 13 }))
				.join(""),
		),
	],
	barrow: [
		wall("M3 90Q16 50 50 48Q84 50 97 90Z"),
		fine(
			"M66 56L80 74M74 58L88 80M58 54L70 70M82 66L92 84M22 72L28 66M34 62L40 58M14 84L19 78",
		),
		wall("M33 90L36 68L43 68L43 90Z M57 90L57 68L64 68L67 90Z"),
		dark(box({ x: 43, top: 72, w: 14, base: 90 })),
		wall("M32 70L35 61L65 61L68 70Z"),
	],
	mound: [
		wall("M4 90Q18 58 50 56Q82 58 96 90Z"),
		fine("M64 62L78 78M73 65L87 83M55 61L67 75M20 80L26 74M34 68L40 65"),
	],
	menhirs: [
		wall("M14 90L16 58L23 50L30 57L32 90Z"),
		wall("M40 90L41 36L49 24L58 33L61 90Z"),
		wall("M70 90L71 62L77 54L85 60L87 90Z"),
		fine("M54 38L56 86M50 50L52 80M27 62L28 86M81 66L82 86"),
	],
	ringStones: [
		...[
			[22, 62],
			[38, 55],
			[55, 53],
			[71, 57],
			[83, 65],
		].map(([x, y]) =>
			wall(
				`M${x - 5} ${y}L${x - 4} ${y - 17}L${x + 3} ${y - 19}L${x + 5} ${y}Z`,
			),
		),
		...[
			[11, 76],
			[24, 86],
			[42, 91],
			[61, 91],
			[79, 86],
			[91, 77],
		].map(([x, y]) =>
			wall(
				`M${x - 6} ${y}L${x - 5} ${y - 20}L${x + 2} ${y - 24}L${x + 6} ${y}Z`,
			),
		),
	],
	dolmen: [
		wall("M22 90L25 54L37 54L38 90Z M64 90L64 54L76 54L80 90Z"),
		dark("M40 86L41 58L62 58L62 86Z"),
		wall("M10 54L16 40L50 34L84 38L92 52L60 57Z"),
		fine("M62 42L70 52M72 42L80 51M71 60L73 86"),
	],
	runestone: [
		wall("M30 90L27 46Q30 20 52 16Q72 22 72 48L69 90Z"),
		line(
			"M37 82L36 48Q39 29 52 26Q63 30 63 48L61 82M50 40L50 74M50 44L57 50M50 54L43 60M50 62L57 68",
		),
	],
	statues: [
		...[20, 50, 80].map((x, k) => {
			const top = [44, 30, 48][k]
			return wall(
				`M${x - 12} 90L${x - 10} ${top + 26}L${x - 8} ${top + 22}L${x - 9} ${top}L${x + 8} ${top}L${x + 8} ${top + 22}L${x + 11} ${top + 26}L${x + 12} 90Z`,
			)
		}),
		line(
			[20, 50, 80]
				.map((x, k) => {
					const top = [44, 30, 48][k]
					return `M${x - 7} ${top + 8}L${x + 7} ${top + 8}M${x} ${top + 8}L${x - 2} ${top + 16}L${x + 2} ${top + 16}M${x - 4} ${top + 21}L${x + 4} ${top + 21}`
				})
				.join(""),
		),
	],
}

export const WAYMARK_GLYPHS = { shared: SHARED, watchtowers: WATCHTOWERS }
