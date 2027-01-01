import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const {
	arch,
	battlement,
	box,
	cone,
	dome,
	eaves,
	hip,
	hogback,
	onion,
	peak,
	saddle,
	spire,
	taper,
} = SHAPES
const { wall, roof, line, fine, oval, tree } = PARTS

const arches = (xs: number[], base: number, r: number, h: number): string =>
	xs.map((cx) => arch({ cx, base, r, h })).join("")
const posts = (xs: number[], top: number, base: number): string =>
	xs.map((x) => `M${x} ${top}L${x} ${base}`).join("")

/** Twin west towers, a long buttressed nave and a spire over the crossing. */
const GOTHIC_CATHEDRAL: Glyph = [
	roof(cone({ cx: 66, base: 44, r: 5, h: 34 })),
	wall(box({ x: 34, top: 50, w: 54, base: 90 })),
	roof("M34 52L40 36L84 36L92 52Z"),
	wall("M88 90L88 58Q98 60 98 70L98 90Z"),
	wall(box({ x: 40, top: 66, w: 50, base: 90 })),
	line(
		`${arches([47, 57, 67, 77], 64, 2.6, 9)}M42 90L42 68L36 56M52 90L52 70L46 58M62 90L62 70L56 58M72 90L72 70L66 58M82 90L82 70L76 58`,
	),
	wall(box({ x: 3, top: 32, w: 14, base: 90 })),
	wall(box({ x: 27, top: 32, w: 14, base: 90 })),
	wall(box({ x: 16, top: 46, w: 12, base: 90 })),
	roof(cone({ cx: 10, base: 33, r: 8, h: 28 })),
	roof(cone({ cx: 34, base: 33, r: 8, h: 28 })),
	line(
		`${arch({ cx: 22, base: 90, r: 5, h: 17 })}M22 55a5 5 0 1 1 -0.1 0Z${arches([10, 34], 50, 2.6, 11)}${arches([10, 34], 70, 2.6, 11)}M10 5L10 1M34 5L34 1M66 10L66 5`,
	),
]
/** A ribbed dome on a drum, a marble nave and a bell tower that stands apart. */
const DOMED_CATHEDRAL: Glyph = [
	wall(box({ x: 54, top: 38, w: 34, base: 60 })),
	roof("M51 40Q52 14 71 10Q90 14 91 40Z"),
	wall(box({ x: 67, top: 3, w: 8, base: 11 })),
	line(
		"M60 46a3 3 0 1 1 -0.1 0ZM71 46a3 3 0 1 1 -0.1 0ZM82 46a3 3 0 1 1 -0.1 0Z",
	),
	fine("M71 11L71 38M62 15L59 38M80 15L83 38"),
	roof(dome({ cx: 88, base: 66, r: 11, h: 13 })),
	wall(box({ x: 46, top: 64, w: 52, base: 90 })),
	wall(box({ x: 26, top: 54, w: 30, base: 90 })),
	roof("M23 56L41 42L59 56Z"),
	line(
		`${arches([34, 48], 90, 3, 11)}${arch({ cx: 41, base: 90, r: 4, h: 16 })}M41 61a4 4 0 1 1 -0.1 0Z${arches([66, 77, 88], 86, 3.5, 13)}`,
	),
	wall(box({ x: 4, top: 20, w: 16, base: 90 })),
	roof(hip({ cx: 12, base: 21, r: 11, h: 8, ridge: 4 })),
	line(
		`M4 38L20 38M4 56L20 56M4 73L20 73${arches([12], 35, 3, 11)}${arches([12], 53, 2.6, 9)}`,
	),
]
/** Five gilded domes on a tall white block, with a belfry beside it. */
const FIVE_DOMES: Glyph = [
	...[38, 82].flatMap((cx) => [
		wall(box({ x: cx - 5, top: 34, w: 10, base: 54 })),
		roof(onion({ cx, base: 35, r: 10, h: 22 })),
	]),
	wall(box({ x: 53, top: 28, w: 14, base: 54 })),
	roof(onion({ cx: 60, base: 29, r: 15, h: 26 })),
	wall("M28 90L28 58Q36 46 44 56Q52 44 60 56Q68 44 76 56Q84 46 92 58L92 90Z"),
	line(
		`M44 56L44 90M76 56L76 90${arch({ cx: 60, base: 90, r: 6, h: 18 })}M60 4L60 0M36 66L36 76M52 62L52 70M68 62L68 70M84 66L84 76`,
	),
	wall(box({ x: 5, top: 52, w: 20, base: 90 })),
	wall(box({ x: 8, top: 34, w: 14, base: 53 })),
	roof(onion({ cx: 15, base: 35, r: 10, h: 20 })),
	line(`${arches([15], 50, 3.5, 12)}${arches([15], 90, 4, 15)}`),
]
/** A cascade of domes between four minarets, behind an arcaded court. */
const IMPERIAL_MOSQUE: Glyph = [
	...[7, 93, 21, 79].flatMap((cx, k) => [
		wall(box({ x: cx - 3, top: k < 2 ? 26 : 18, w: 6, base: 80 })),
		roof(cone({ cx, base: k < 2 ? 27 : 19, r: 5, h: 15 })),
		line(`M${cx - 5} ${k < 2 ? 42 : 34}L${cx + 5} ${k < 2 ? 42 : 34}`),
	]),
	wall(box({ x: 32, top: 38, w: 36, base: 60 })),
	roof(dome({ cx: 50, base: 40, r: 20, h: 25 })),
	roof(dome({ cx: 33, base: 56, r: 12, h: 14 })),
	roof(dome({ cx: 67, base: 56, r: 12, h: 14 })),
	wall(box({ x: 20, top: 55, w: 60, base: 76 })),
	line(`M50 15L50 8${arches([32, 44, 56, 68], 73, 3, 11)}`),
	wall(box({ x: 4, top: 72, w: 92, base: 91 })),
	wall(box({ x: 42, top: 64, w: 16, base: 91 })),
	line(
		`${arch({ cx: 50, base: 91, r: 5, h: 18 })}${arches([12, 23, 34, 66, 77, 88], 90, 3.6, 12)}`,
	),
]
/** A great walled prayer hall under one massive stepped minaret. */
const PILLARED_MOSQUE: Glyph = [
	wall(box({ x: 38, top: 34, w: 24, base: 72 })),
	wall(box({ x: 42, top: 18, w: 16, base: 35 })),
	roof(dome({ cx: 50, base: 19, r: 8, h: 11 })),
	line(
		`${arches([50], 32, 3.5, 11)}${arches([45, 55], 52, 3, 11)}M50 8L50 3M38 58L62 58`,
	),
	...[18, 82].map((cx) => roof(dome({ cx, base: 62, r: 11, h: 15 }))),
	wall(battlement({ x: 3, top: 58, w: 94, base: 91, teeth: 12, tooth: 5 })),
	line(
		`${arch({ cx: 50, base: 91, r: 7, h: 22 })}${arches([13, 26, 74, 87], 90, 5, 17)}`,
	),
]
/** A cliff of earth set with towers and studded with beams, on a terrace. */
const EARTHEN_MOSQUE: Glyph = [
	wall(taper({ x: 6, top: 46, w: 88, base: 82, inset: 1 })),
	...[16, 33, 67, 84].map((cx) =>
		wall(`M${cx - 4} 82L${cx - 3} 44L${cx} 32L${cx + 3} 44L${cx + 4} 82Z`),
	),
	wall("M41 82L43 22L50 8L57 22L59 82Z"),
	wall("M19 82L21 34L25 23L29 34L31 82Z"),
	wall("M69 82L71 34L75 23L79 34L81 82Z"),
	line(
		`M39 34L61 34M39 48L61 48M38 61L62 61M18 46L32 46M17 60L33 60M68 46L82 46M67 60L83 60M50 8L50 2M25 23L25 18M75 23L75 18${arch({ cx: 50, base: 82, r: 4, h: 14 })}`,
	),
	wall(taper({ x: 2, top: 80, w: 96, base: 91, inset: 2 })),
	line("M43 80L41 91M57 80L59 91M42 86L58 86"),
]
/** A vast thatched shrine among lesser ones, inside a fence of reeds. */
const ROYAL_SHRINE: Glyph = [
	wall(box({ x: 27, top: 64, w: 46, base: 82 })),
	roof("M20 69Q28 34 50 12Q72 34 80 69Z"),
	fine("M31 48Q50 54 69 48M40 30Q50 33 60 30M25 60Q50 67 75 60"),
	line(`${posts([33, 41, 59, 67], 68, 82)}M50 12L50 3`),
	...[15, 85].flatMap((cx) => [
		wall(box({ x: cx - 9, top: 68, w: 18, base: 84 })),
		roof(cone({ cx, base: 70, r: 14, h: 24 })),
	]),
	wall("M2 92L2 80L42 84L42 92ZM98 92L98 80L58 84L58 92Z"),
	line(posts([10, 18, 26, 34, 66, 74, 82, 90], 83, 92)),
]
/** A gate, a great hall and two pagodas in one walled court. */
const TEMPLE_COURT: Glyph = [
	...[14, 86].flatMap((cx) => [
		...[74, 58, 42, 28].flatMap((base, tier) => [
			wall(
				box({
					x: cx - 6 + tier,
					top: base - 10,
					w: 12 - 2 * tier,
					base: base + 4,
				}),
			),
			roof(
				eaves({
					cx,
					base: base - 6,
					r: 13 - 1.5 * tier,
					h: 8,
					ridge: 5 - tier,
				}),
			),
		]),
		line(`M${cx} 14L${cx} 6`),
	]),
	wall(box({ x: 30, top: 50, w: 40, base: 70 })),
	roof(eaves({ cx: 50, base: 54, r: 31, h: 14, ridge: 18 })),
	wall(box({ x: 36, top: 34, w: 28, base: 42 })),
	roof(eaves({ cx: 50, base: 37, r: 26, h: 18, ridge: 12 })),
	line(posts([38, 46, 54, 62], 56, 70)),
	wall(box({ x: 3, top: 74, w: 94, base: 91 })),
	roof(box({ x: 1, top: 69, w: 98, base: 76 })),
	wall(box({ x: 36, top: 70, w: 28, base: 91 })),
	roof(eaves({ cx: 50, base: 74, r: 22, h: 12, ridge: 10 })),
	line(arches([42, 50, 58], 91, 2.6, 11)),
]
/** A broad hall and a pagoda behind a shrine gate. */
const SHRINE_PRECINCT: Glyph = [
	...[70, 55, 41, 28].flatMap((base, tier) => {
		const r = 19 - 2 * tier
		return [
			wall(
				box({ x: 82 - r * 0.42, top: base - 9, w: r * 0.84, base: base + 8 }),
			),
			roof(eaves({ cx: 82, base: base - 4, r, h: 8, ridge: r * 0.4 })),
		]
	}),
	line("M82 16L82 4M79 9L85 9"),
	wall(box({ x: 14, top: 54, w: 46, base: 78 })),
	roof(eaves({ cx: 37, base: 58, r: 35, h: 14, ridge: 22 })),
	roof(eaves({ cx: 37, base: 44, r: 27, h: 22, ridge: 11 })),
	line(posts([22, 30, 44, 52], 61, 78)),
	wall(box({ x: 6, top: 77, w: 90, base: 91 })),
	wall(box({ x: 25, top: 68, w: 4.5, base: 93 })),
	wall(box({ x: 45, top: 68, w: 4.5, base: 93 })),
	wall(box({ x: 23, top: 72, w: 29, base: 76 })),
	roof("M18 61Q37 67 56 61L54 68Q37 72 20 68Z"),
]
/** Carved gate towers that climb above the walls of a temple city. */
const GATE_TOWERS: Glyph = [
	wall("M70 72L76 34L90 34L96 72Z"),
	roof(hip({ cx: 83, base: 36, r: 9, h: 8, ridge: 5 })),
	line("M72 62L94 62M73 53L93 53M75 44L91 44"),
	wall(spire({ cx: 14, base: 72, r: 11, h: 34 })),
	line("M5 60L23 60M7 50L21 50M14 38L14 31"),
	wall(box({ x: 2, top: 70, w: 96, base: 91 })),
	line(posts([8, 15, 22, 78, 85, 92], 76, 91)),
	wall("M28 91L38 18L62 18L72 91Z"),
	roof("M36 20Q38 8 50 8Q62 8 64 20Z"),
	line(
		`M30 78L70 78M31 67L69 67M33 56L67 56M34 46L66 46M36 36L64 36M37 27L63 27M42 8L42 3M50 8L50 2M58 8L58 3${arch({ cx: 50, base: 91, r: 5, h: 15 })}`,
	),
	fine(
		`${posts([42, 50, 58], 47, 55)}${posts([40, 50, 60], 57, 66)}${posts([44, 50, 56], 37, 45)}`,
	),
]
/** A bell-shaped relic tower beside a hall with many-tiered roofs. */
const RELIC_MONASTERY: Glyph = [
	wall(taper({ x: 52, top: 72, w: 46, base: 91, inset: 4 })),
	wall("M58 73Q60 62 65 58Q66 40 75 38Q84 40 85 58Q90 62 92 73Z"),
	wall(cone({ cx: 75, base: 39, r: 7, h: 35 })),
	line("M62 62L88 62M65 53L85 53M70 27L80 27M71 20L79 20M52 82L98 82"),
	wall(box({ x: 8, top: 60, w: 42, base: 84 })),
	roof(saddle({ cx: 29, base: 64, r: 28, h: 20, ridge: 20 })),
	roof(saddle({ cx: 29, base: 50, r: 21, h: 20, ridge: 15 })),
	roof(peak({ cx: 29, base: 37, r: 15, h: 26 })),
	wall(box({ x: 3, top: 83, w: 52, base: 91 })),
	line(`${posts([14, 22, 36, 44], 65, 83)}M26 83L26 70L32 70L32 83`),
]
/** A walled camp-temple: a tall hall, white relic mounds and great tents. */
const STEPPE_TEMPLE: Glyph = [
	wall(box({ x: 30, top: 50, w: 40, base: 76 })),
	roof(eaves({ cx: 50, base: 54, r: 33, h: 15, ridge: 20 })),
	wall(box({ x: 37, top: 32, w: 26, base: 42 })),
	roof(eaves({ cx: 50, base: 36, r: 25, h: 21, ridge: 7 })),
	line(`M50 15L50 6${posts([38, 62], 56, 76)}M45 76L45 61L55 61L55 76`),
	...[16, 84].flatMap((cx) => [
		wall(box({ x: cx - 11, top: 60, w: 22, base: 78 })),
		roof(dome({ cx, base: 62, r: 14, h: 16 })),
		line(`M${cx} 46L${cx} 40`),
	]),
	wall(box({ x: 3, top: 76, w: 94, base: 91 })),
	...[8, 29, 71, 92].map((cx) =>
		wall(`M${cx - 5} 77Q${cx - 5} 68 ${cx} 58Q${cx + 5} 68 ${cx + 5} 77Z`),
	),
	line(arch({ cx: 50, base: 91, r: 6, h: 16 })),
]
/** White halls stacked up a rock, with a golden roof on the highest. */
const STACKED_MONASTERY: Glyph = [
	wall(taper({ x: 34, top: 20, w: 32, base: 56, inset: 2 })),
	roof(box({ x: 35, top: 15, w: 30, base: 23 })),
	roof(eaves({ cx: 50, base: 16, r: 17, h: 11, ridge: 7 })),
	wall(taper({ x: 8, top: 40, w: 34, base: 70, inset: 3 })),
	roof(box({ x: 10, top: 35, w: 30, base: 43 })),
	wall(taper({ x: 58, top: 40, w: 34, base: 70, inset: 3 })),
	roof(box({ x: 60, top: 35, w: 30, base: 43 })),
	wall(taper({ x: 2, top: 62, w: 96, base: 91, inset: 7 })),
	line(
		`${posts([42, 50, 58], 29, 35)}${posts([42, 50, 58], 42, 48)}${posts([18, 25, 32, 68, 75, 82], 48, 54)}${posts([22, 78], 68, 73)}M16 90L50 74L84 90M50 5L50 1`,
	),
]
/** One broad pyramid with two stairs, up to a pair of shrines. */
const TWIN_PYRAMID: Glyph = [
	wall(taper({ x: 2, top: 74, w: 96, base: 91, inset: 6 })),
	wall(taper({ x: 10, top: 57, w: 80, base: 75, inset: 5 })),
	wall(taper({ x: 17, top: 41, w: 66, base: 58, inset: 4 })),
	...[34, 66].flatMap((cx) => [
		wall(box({ x: cx - 9, top: 26, w: 18, base: 42 })),
		roof(taper({ x: cx - 11, top: 10, w: 22, base: 28, inset: 3 })),
		wall(`M${cx - 7} 41L${cx + 7} 41L${cx + 9} 91L${cx - 9} 91Z`),
		line(
			`M${cx - 3} 41L${cx - 3} 32L${cx + 3} 32L${cx + 3} 41M${cx - 7} 50L${cx + 7} 50M${cx - 7} 58L${cx + 7} 58M${cx - 8} 66L${cx + 8} 66M${cx - 8} 74L${cx + 8} 74M${cx - 9} 82L${cx + 9} 82M${cx - 6} 10L${cx - 6} 5M${cx} 10L${cx} 4M${cx + 6} 10L${cx + 6} 5`,
		),
	]),
]
/** A terraced mound with its temple, above lesser mounds and a ring of posts. */
const GREAT_MOUND: Glyph = [
	wall("M14 78L26 40L74 40L86 78Z"),
	wall(box({ x: 36, top: 28, w: 28, base: 41 })),
	roof(hip({ cx: 50, base: 31, r: 21, h: 21, ridge: 8 })),
	line(
		"M42 41L36 78M58 41L64 78M41 50L59 50M39 59L61 59M38 68L62 68M50 10L50 3M20 59L38 59M62 59L80 59",
	),
	...[14, 86].flatMap((cx) => [
		wall(taper({ x: cx - 13, top: 72, w: 26, base: 90, inset: 6 })),
		roof(hip({ cx, base: 74, r: 9, h: 11, ridge: 3 })),
	]),
	line(posts([33, 41, 49, 57, 65], 80, 91)),
]
/** A high-gabled hall of the gods beside an old tree and a mound. */
const GODS_HALL: Glyph = [
	line("M16 90L16 52"),
	roof(tree(16, 60, 13)),
	wall(box({ x: 30, top: 60, w: 64, base: 90 })),
	roof(hogback({ cx: 62, base: 66, r: 38, h: 38, ridge: 31 })),
	wall(box({ x: 54, top: 20, w: 16, base: 34 })),
	roof(cone({ cx: 62, base: 24, r: 16, h: 21 })),
	wall(box({ x: 50, top: 60, w: 24, base: 90 })),
	roof(cone({ cx: 62, base: 64, r: 20, h: 26 })),
	line(`M56 90L56 74L68 74L68 90${posts([38, 44, 80, 86], 69, 90)}`),
	fine("M40 36L36 62M50 32L48 50M74 32L77 50M84 36L88 62"),
	wall(dome({ cx: 18, base: 91, r: 14, h: 13 })),
]
/** Stepped stone terraces, an offering tower and carved figures. */
const GREAT_MARAE: Glyph = [
	wall(taper({ x: 30, top: 70, w: 68, base: 84, inset: 4 })),
	wall(taper({ x: 37, top: 57, w: 54, base: 71, inset: 4 })),
	wall(taper({ x: 44, top: 45, w: 40, base: 58, inset: 4 })),
	wall(box({ x: 54, top: 34, w: 20, base: 46 })),
	roof(peak({ cx: 64, base: 38, r: 18, h: 34 })),
	line(
		"M8 84L12 26M28 84L24 26M9 66L27 66M10 50L26 50M11 36L25 36M9 66L26 50M27 66L10 50",
	),
	roof(peak({ cx: 18, base: 29, r: 12, h: 24 })),
	wall(box({ x: 2, top: 82, w: 96, base: 91 })),
	...[38, 62, 86].map((cx) =>
		wall(`M${cx - 4} 91L${cx - 4} 76Q${cx} 68 ${cx + 4} 76L${cx + 4} 91Z`),
	),
]
/** A great house in terraces, curved round its sunken round chambers. */
const GREAT_HOUSE: Glyph = [
	wall(box({ x: 22, top: 26, w: 56, base: 48 })),
	wall(box({ x: 13, top: 40, w: 74, base: 62 })),
	wall(box({ x: 4, top: 54, w: 92, base: 78 })),
	line(
		`${posts([32, 44, 56, 68], 32, 37)}${posts([22, 36, 50, 64, 78], 46, 51)}${posts([12, 24, 38, 62, 76, 88], 61, 67)}M46 40L44 24M52 40L50 24M45 30L51 30M45 35L51 35M70 54L74 38M76 54L80 38M71 47L78 47`,
	),
	wall("M4 76Q50 102 96 76L96 78L4 78Z"),
	...[28, 50, 72].flatMap((cx) => [
		wall(oval(cx, cx === 50 ? 83 : 79, 10, 6)),
		roof(oval(cx, cx === 50 ? 83 : 79, 5, 2.6)),
	]),
]
/** A sun temple on a curve of perfect stone, over stepped terraces. */
const SUN_TEMPLE: Glyph = [
	roof("M50 16a9 9 0 1 1 -0.1 0Z"),
	line("M50 12L50 5M38 18L32 12M62 18L68 12M35 27L27 27M65 27L73 27"),
	...[18, 82].flatMap((cx) => [
		wall(box({ x: cx - 13, top: 44, w: 26, base: 62 })),
		roof(hip({ cx, base: 47, r: 17, h: 18, ridge: 10 })),
	]),
	wall("M28 64L31 38L69 38L72 64Z"),
	line("M44 64L46 48L54 48L56 64M36 46L36 53M64 46L64 53"),
	wall("M4 78L7 62Q50 54 93 62L96 78Z"),
	wall("M1 91L4 75Q50 67 96 75L99 91Z"),
	line("M45 58L42 88M55 58L58 88M44 66L56 66M43 73L57 73M43 81L57 81"),
	fine(
		"M12 68L36 65M64 65L88 68M8 82L38 79M62 79L92 82M24 66L24 74M76 66L76 74M20 81L20 90M80 81L80 90",
	),
]

/** The greatest temple of each style; the people of the ice have none. */
const TEMPLES: Partial<Record<SettlementStyle, Glyph>> & { gabled: Glyph } = {
	gabled: GOTHIC_CATHEDRAL,
	mediterranean: DOMED_CATHEDRAL,
	onion: FIVE_DOMES,
	domed: IMPERIAL_MOSQUE,
	towerhouse: PILLARED_MOSQUE,
	mudbrick: EARTHEN_MOSQUE,
	thatched: ROYAL_SHRINE,
	pagoda: TEMPLE_COURT,
	japanese: SHRINE_PRECINCT,
	indic: GATE_TOWERS,
	stilted: RELIC_MONASTERY,
	yurt: STEPPE_TEMPLE,
	tibetan: STACKED_MONASTERY,
	pyramid: TWIN_PYRAMID,
	lodge: GREAT_MOUND,
	norse: GODS_HALL,
	polynesian: GREAT_MARAE,
	pueblo: GREAT_HOUSE,
	andean: SUN_TEMPLE,
}

export const GREAT_TEMPLE_GLYPHS = { styles: TEMPLES }
