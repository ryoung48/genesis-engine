import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import { WONDER_PENS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/wonders/pens"

const { arch, box, taper } = SHAPES
const { wall, roof, dark, line, fine } = PARTS
const { oval, tree, rows } = WONDER_PENS

/** A long-faced stone head with a heavy brow, and a top-knot of darker stone. */
const head = ({ cx, base, r }: { cx: number; base: number; r: number }) => {
	const x = (share: number) => cx + share * r
	const y = (share: number) => base - share * r
	return [
		wall(
			`M${x(-0.95)} ${base}L${x(-0.8)} ${y(1.5)}L${x(-0.75)} ${y(3.9)}Q${cx} ${y(4.4)} ${x(0.75)} ${y(3.9)}L${x(0.8)} ${y(1.5)}L${x(0.95)} ${base}Z`,
		),
		roof(
			`M${x(-0.72)} ${y(4)}L${x(-0.62)} ${y(5)}Q${cx} ${y(5.3)} ${x(0.62)} ${y(5)}L${x(0.72)} ${y(4)}Q${cx} ${y(4.4)} ${x(-0.72)} ${y(4)}Z`,
		),
		dark(
			`M${x(-0.6)} ${y(3.25)}L${x(-0.15)} ${y(3.15)}L${x(-0.2)} ${y(2.85)}L${x(-0.55)} ${y(2.9)}ZM${x(0.6)} ${y(3.25)}L${x(0.15)} ${y(3.15)}L${x(0.2)} ${y(2.85)}L${x(0.55)} ${y(2.9)}Z`,
		),
		line(
			`M${x(-0.1)} ${y(3)}L${x(-0.25)} ${y(1.95)}L${x(0.25)} ${y(1.95)}L${x(0.1)} ${y(3)}M${x(-0.38)} ${y(1.45)}L${x(0.38)} ${y(1.45)}`,
		),
	]
}

const column = (x: number): string => box({ x, top: 46, w: 4.4, base: 80 })

const GLYPHS = {
	greatPyramid: [
		wall("M66 62L82 38L98 62Z"),
		roof("M82 38L98 62L88 62Z"),
		wall("M2 90L46 16L90 90Z"),
		roof("M46 16L90 90L64 90Z"),
		fine(
			"M39 28L50 28M32 40L53 40M25 52L55 52M18 64L58 64M11 76L61 76M46 28L46 40M39 40L39 52M48 52L48 64M32 52L32 64M25 64L25 76M41 64L41 76M52 76L52 90M34 76L34 90M17 76L17 90",
		),
		line("M28 90L28 82L34 82L34 90"),
	],
	/** A lion with the head of a king, lying on a low terrace. */
	sphinx: [
		wall(taper({ x: 2, top: 84, w: 96, base: 90, inset: 2 })),
		wall(
			"M38 84L38 54Q46 46 62 47Q80 45 89 53Q97 62 95 84L72 84Q70 72 78 66Q70 74 68 84Z",
		),
		line("M95 78Q100 70 95 60Q92 54 97 50"),
		wall("M6 84L6 76Q8 72 14 73L40 73L40 84ZM10 80L44 77L44 84L10 84Z"),
		wall("M24 74L27 48L47 48L50 74Z"),
		roof("M23 20Q36 8 49 20L55 50L45 54L27 54L17 50Z"),
		wall("M28 24Q36 18 44 24L43 40Q36 47 29 40Z"),
		line("M31 30L34 30M38 30L41 30M33 39L39 39M36 31L35 35L37 35"),
		dark("M34 45L38 45L37.5 54L34.5 54Z"),
		fine(
			"M26 24L21 48M46 24L51 48M24 32L27 32M22 40L28 40M45 32L48 32M44 40L50 40M20 46L28 46M44 46L52 46M29 58L46 58M28 64L47 64M12 80L12 84M17 80L17 84M56 52L54 62M64 52L62 60M82 72Q88 74 89 82",
		),
	],
	/** A broad pyramid of steps, with a stair up its face to a shrine. */
	sunPyramid: [
		roof("M38 26L50 15L62 26Z"),
		wall(box({ x: 40, top: 25, w: 20, base: 36 })),
		wall(taper({ x: 29, top: 35, w: 42, base: 49, inset: 4 })),
		wall(taper({ x: 20, top: 48, w: 60, base: 62, inset: 4 })),
		wall(taper({ x: 11, top: 61, w: 78, base: 76, inset: 4 })),
		wall(taper({ x: 2, top: 75, w: 96, base: 90, inset: 4 })),
		roof("M42 90L45 35L55 35L58 90Z"),
		dark("M47 36L47 29L53 29L53 36Z"),
		fine(
			`${rows({ from: 40, to: 88, by: 5, x: 43.5, w: 13 })}M26 42L26 48M35 41L41 41M59 41L67 41M26 55L40 55M60 55L74 55M17 68L40 68M60 68L83 68M8 83L39 83M61 83L92 83`,
		),
	],
	/** A temple with columns on every side, seen from one corner. */
	columnTemple: [
		wall(taper({ x: 2, top: 84, w: 96, base: 90, inset: 2 })),
		wall(taper({ x: 5, top: 79, w: 90, base: 85, inset: 2 })),
		dark("M10 48L92 48L92 79L10 79Z"),
		...[10, 18.5, 27, 35.5, 44, 54, 62.5, 71, 79.5, 88].map((x) =>
			wall(column(x)),
		),
		wall(box({ x: 7, top: 39, w: 88, base: 47 })),
		roof("M28 18L82 20L97 39L49 39Z"),
		wall("M5 39L28 17L51 39Z"),
		line("M49 39L49 47M17 36L28 25L39 36Z"),
		fine(
			"M36 21L56 38M45 21L66 38M54 21L75 38M63 21L84 38M72 21L91 37M14 41L14 45M21 41L21 45M28 41L28 45M35 41L35 45M42 41L42 45M58 41L58 45M67 41L67 45M76 41L76 45M85 41L85 45",
		),
	],
	/** A bronze giant astride the harbour mouth, with a torch. */
	colossus: [
		wall(taper({ x: 14, top: 79, w: 28, base: 90, inset: 3 })),
		wall(taper({ x: 58, top: 79, w: 28, base: 90, inset: 3 })),
		wall("M39 52L53 52L49 60L37 79L24 79L25 75L30 73Z"),
		wall("M47 52L61 52L70 73L75 75L76 79L63 79L51 60Z"),
		wall("M38 28Q50 23 62 28L59 49L41 49Z"),
		roof("M41 46L59 46L65 61Q50 66 35 61Z"),
		wall("M39 28L29 42L36 51L41 47L36 41L43 34Z"),
		wall("M59 27L70 12L76 15L64 35Z"),
		wall(oval({ cx: 50, cy: 17, rx: 6.5, ry: 7.5 })),
		roof("M69 12Q66 5 73 0Q81 5 77 14Z"),
		line("M44 11L39 6M47 9L44 2M53 9L55 2M56 11L61 7"),
		fine(
			"M43 50L41 61M48 50L47 63M53 50L54 63M57 50L60 61M50 28L50 42M43 35Q47 38 50 35Q53 38 57 35M33 70L36 73M64 73L67 70M4 88Q8 85 12 88M44 88Q50 84 56 88M88 88Q92 85 96 88",
		),
	],
	/** Terraces grown over with trees and creepers, with water falling from the top. */
	gardens: [
		roof(
			`${tree({ x: 36, y: 23, r: 6 })}${tree({ x: 50, y: 20, r: 8 })}${tree({ x: 64, y: 23, r: 6 })}`,
		),
		wall(taper({ x: 31, top: 22, w: 38, base: 42, inset: 1 })),
		roof(
			`${tree({ x: 21, y: 43, r: 6 })}${tree({ x: 31, y: 43, r: 5 })}${tree({ x: 69, y: 43, r: 5 })}${tree({ x: 79, y: 43, r: 6 })}`,
		),
		wall(taper({ x: 16, top: 42, w: 68, base: 65, inset: 1 })),
		roof(
			`${tree({ x: 7, y: 66, r: 5 })}${tree({ x: 17, y: 66, r: 6 })}${tree({ x: 83, y: 66, r: 6 })}${tree({ x: 93, y: 66, r: 5 })}`,
		),
		wall(taper({ x: 2, top: 65, w: 96, base: 90, inset: 1 })),
		...[11, 26, 74, 89].map((cx) => dark(arch({ cx, base: 90, r: 4, h: 13 }))),
		...[25, 75].map((cx) => dark(arch({ cx, base: 65, r: 3.5, h: 11 }))),
		roof(
			"M31 22L42 22L40 29L36 25L34 32ZM58 22L69 22L66 32L63 26L60 29ZM16 42L40 42L37 48L32 45L28 50L22 46L18 53ZM60 42L84 42L82 53L77 46L72 50L67 45L63 48ZM3 65L42 65L38 72L31 68L25 75L18 69L11 76L6 70ZM58 65L97 65L94 70L89 76L82 69L75 75L69 68L62 72Z",
		),
		wall("M46 22L54 22L55 86Q50 92 45 86Z"),
		fine("M48.5 26L48 84M51.5 30L52 86M42 88Q45 84 48 88M52 88Q55 84 58 88"),
	],
	/** A ring of great stones joined by lintels around a few taller ones. */
	stoneCircle: [
		...[20, 35, 50, 65, 80].map((x) =>
			wall(box({ x: x - 3, top: 40 + Math.abs(x - 50) / 6, w: 6, base: 62 })),
		),
		wall("M15 45Q50 31 85 45L85 39Q50 25 15 39Z"),
		wall(box({ x: 39, top: 50, w: 7, base: 77 })),
		wall(box({ x: 54, top: 50, w: 7, base: 77 })),
		wall(box({ x: 35, top: 43, w: 30, base: 51 })),
		wall(taper({ x: 2, top: 51, w: 10, base: 74, inset: 1 })),
		wall(taper({ x: 88, top: 51, w: 10, base: 74, inset: 1 })),
		wall(box({ x: 11, top: 64, w: 8, base: 86 })),
		wall(box({ x: 27, top: 65, w: 8, base: 89 })),
		wall("M8 57L38 58L38 65L8 64Z"),
		wall(taper({ x: 76, top: 62, w: 10, base: 87, inset: 1 })),
		wall("M49 84L68 80L70 86L51 90Z"),
		fine(
			"M6 56L6 70M15 68L15 82M31 70L31 85M43 55L43 73M58 55L58 73M81 67L81 83M92 56L92 70M54 86L64 83M23 60L23 62M50 46L50 48",
		),
	],
	/** Heads of stone in a row on a platform, looking inland. */
	giantHeads: [
		...head({ cx: 16, base: 80, r: 8 }),
		...head({ cx: 84, base: 80, r: 8.5 }),
		...head({ cx: 38, base: 81, r: 11 }),
		...head({ cx: 63, base: 81, r: 10 }),
		wall(taper({ x: 1, top: 80, w: 98, base: 90, inset: 3 })),
		fine(
			"M4 85L96 85M14 81L14 85M28 81L28 85M44 81L44 85M58 81L58 85M74 81L74 85M88 81L88 85M20 85L20 89M36 85L36 89M52 85L52 89M66 85L66 89M82 85L82 89",
		),
	],
} satisfies Record<string, Glyph>

export const ANCIENT_WONDERS = { glyphs: GLYPHS }
