import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { arch, box, cone, dome, onion, peak, taper } = SHAPES
const { wall, roof, dark, line, fine } = PARTS

/** How far the leaning tower is out of true, across for each step up. */
const LEAN = 0.15
const LOFTS = [78, 67.5, 57, 46.5, 36, 25.5]

/** One storey of the leaning tower, from its floor to its ceiling. */
const drum = ({ x, top, w, base }: Parameters<typeof box>[0]): string => {
	const at = (y: number) => x + LEAN * (90 - y)
	return `M${at(base)} ${base}L${at(top)} ${top}L${at(top) + w} ${top + 3}L${at(base) + w} ${base + 3}Z`
}

const bulb = ({
	cx,
	top,
	base,
	r,
}: {
	cx: number
	top: number
	base: number
	r: number
}) => [
	wall(box({ x: cx - 0.7 * r, top, w: 1.4 * r, base })),
	roof(onion({ cx, base: top, r, h: 2.5 * r })),
	line(`M${cx} ${top - 2.5 * r}L${cx} ${top - 2.5 * r - 4}`),
]

const GLYPHS = {
	greatLight: [
		wall(taper({ x: 14, top: 80, w: 72, base: 90, inset: 2 })),
		wall(taper({ x: 27, top: 46, w: 46, base: 81, inset: 5 })),
		wall(taper({ x: 37, top: 27, w: 26, base: 47, inset: 3 })),
		wall(box({ x: 43, top: 16, w: 14, base: 28 })),
		roof("M42 16Q40 7 50 1Q60 7 58 16Z"),
		line(
			`${arch({ cx: 50, base: 81, r: 5, h: 14 })}M29 62L71 62M40 52L40 57M50 52L50 57M60 52L60 57M50 33L50 40M39 68L39 73M61 68L61 73`,
		),
		fine("M34 12L24 7M34 18L22 19M66 12L76 7M66 18L78 19"),
	],
	/** A single spire of pierced stone that soars over a great church. */
	greatTower: [
		roof("M48 72L55 57L90 57L97 72Z"),
		wall(box({ x: 48, top: 71, w: 49, base: 90 })),
		wall(box({ x: 8, top: 68, w: 42, base: 90 })),
		roof(cone({ cx: 11, base: 69, r: 4, h: 14 })),
		roof(cone({ cx: 47, base: 69, r: 4, h: 14 })),
		wall(box({ x: 18, top: 52, w: 22, base: 90 })),
		roof(cone({ cx: 19, base: 53, r: 3.5, h: 14 })),
		roof(cone({ cx: 39, base: 53, r: 3.5, h: 14 })),
		wall(box({ x: 22, top: 38, w: 14, base: 53 })),
		wall(peak({ cx: 29, base: 39, r: 9, h: 38 })),
		dark(arch({ cx: 29, base: 90, r: 4.5, h: 14 })),
		dark(arch({ cx: 29, base: 51, r: 2.5, h: 10 })),
		line(
			"M29 60a5 5 0 1 1 -0.1 0ZM13 75L13 84M45 75L45 84M57 77L57 86M66 77L66 86M75 77L75 86M84 77L84 86M92 77L92 86",
		),
		fine(
			"M25 32L33 32M26.5 25L31.5 25M27.5 18L30.5 18M24 37L31 27M34 37L27 27M62 59L58 70M71 59L70 70M80 59L82 70M88 59L92 70M25 55L25 58M33 55L33 58",
		),
	],
	/** A round bell tower of arcades, well out of true. */
	leaningTower: [
		roof("M3 66L9 54L29 54L35 66Z"),
		wall(box({ x: 2, top: 66, w: 33, base: 90 })),
		wall(taper({ x: 30, top: 86, w: 50, base: 91, inset: 2 })),
		wall(drum({ x: 36, top: 78, w: 34, base: 88 })),
		...LOFTS.slice(1).map((top, k) =>
			wall(drum({ x: 36, top, w: 34, base: LOFTS[k] })),
		),
		wall(drum({ x: 41, top: 13, w: 24, base: 26 })),
		roof("M53 13Q64 6 76 16Z"),
		dark(
			LOFTS.slice(0, -1)
				.flatMap((base) =>
					[0.14, 0.32, 0.5, 0.68, 0.86].map((share) =>
						arch({
							cx: 36 + LEAN * (94 - base) + 34 * share,
							base: base - 1 + 3 * share,
							r: 1.7,
							h: 6.5,
						}),
					),
				)
				.join(""),
		),
		dark(arch({ cx: 58, base: 24.5, r: 2, h: 7 })),
		dark(arch({ cx: 66, base: 25.5, r: 2, h: 7 })),
		line(
			`${arch({ cx: 53, base: 89, r: 2.5, h: 7 })}M8 73L8 83M15 73L15 83M22 73L22 83M29 73L29 83`,
		),
		fine("M12 56L9 64M19 56L18 64M26 56L28 64"),
	],
	/** A vast shallow dome, held up by half domes and buttresses. */
	greatDome: [
		line("M50 12L50 3M47 6L53 6"),
		roof(dome({ cx: 50, base: 36, r: 25, h: 24 })),
		wall(box({ x: 24, top: 35, w: 52, base: 43 })),
		roof("M10 60Q12 42 30 42L30 60Z"),
		roof("M90 60Q88 42 70 42L70 60Z"),
		wall("M28 62L28 48Q50 34 72 48L72 62Z"),
		wall(box({ x: 6, top: 59, w: 88, base: 73 })),
		wall(taper({ x: 20, top: 46, w: 11, base: 73, inset: 1.5 })),
		wall(taper({ x: 69, top: 46, w: 11, base: 73, inset: 1.5 })),
		roof("M2 74L7 68L93 68L98 74Z"),
		wall(box({ x: 2, top: 73, w: 96, base: 90 })),
		dark(
			[41, 50, 59].map((cx) => arch({ cx, base: 66, r: 2.6, h: 10 })).join(""),
		),
		dark(arch({ cx: 50, base: 90, r: 5, h: 13 })),
		dark(
			[30, 37, 44, 51, 58, 65, 70]
				.map((x) => box({ x: x - 0.8, top: 37.5, w: 1.6, base: 41 }))
				.join(""),
		),
		line(
			[12, 24, 36, 64, 76, 88]
				.map((cx) => arch({ cx, base: 86, r: 3, h: 9 }))
				.join(""),
		),
		fine(
			"M50 13L50 35M41 14Q36 22 35 35M59 14Q64 22 65 35M22 44Q17 50 16 58M78 44Q83 50 84 58M36 52Q50 42 64 52",
		),
	],
	/** A huddle of towers under swelling domes, no two alike, around a tall tent roof. */
	manyDomes: [
		...bulb({ cx: 27, top: 42, base: 70, r: 7.5 }),
		...bulb({ cx: 73, top: 42, base: 70, r: 7.5 }),
		wall(box({ x: 41, top: 42, w: 18, base: 72 })),
		roof(cone({ cx: 50, base: 43, r: 12, h: 29 })),
		roof(onion({ cx: 50, base: 16, r: 4, h: 10 })),
		line("M50 6L50 1M48 3L52 3"),
		...bulb({ cx: 12, top: 56, base: 78, r: 7.5 }),
		...bulb({ cx: 88, top: 56, base: 78, r: 7.5 }),
		...bulb({ cx: 38, top: 60, base: 78, r: 7 }),
		...bulb({ cx: 62, top: 60, base: 78, r: 7 }),
		wall(box({ x: 3, top: 76, w: 94, base: 90 })),
		dark(
			[12, 27, 73, 88]
				.map((cx) => arch({ cx, base: 89, r: 3.5, h: 9 }))
				.join(""),
		),
		dark(arch({ cx: 50, base: 90, r: 5, h: 12 })),
		fine(
			"M24 39Q22 32 27 26M30 39Q32 32 27 26M70 39L77 33M69 35L75 30M12 53L12 40M8 52Q6 46 12 40M16 52Q18 46 12 40M85 52L92 47M84 48L90 44M35 56L41 56M34 52L42 52M62 58L62 45M58 54L66 54M43 40L57 40M45 33L55 33M47 26L53 26M3 80L42 80M58 80L97 80",
		),
	],
	/** A church of timber, roof upon roof, with dragons at its gables. */
	staveChurch: [
		wall(box({ x: 45, top: 14, w: 10, base: 24 })),
		roof(peak({ cx: 50, base: 15, r: 8, h: 14 })),
		roof("M33 42L46 22L54 22L67 42Z"),
		wall(box({ x: 37, top: 41, w: 26, base: 50 })),
		roof("M21 64L36 47L64 47L79 64Z"),
		wall(box({ x: 26, top: 63, w: 48, base: 73 })),
		roof("M7 82L24 70L76 70L93 82Z"),
		wall(box({ x: 13, top: 81, w: 74, base: 90 })),
		wall("M39 90L39 76L50 58L61 76L61 90Z"),
		roof("M34 78L50 54L66 78L60 78L50 63L40 78Z"),
		dark(arch({ cx: 50, base: 90, r: 4.5, h: 13 })),
		line(
			"M46 22Q40 21 39 15M54 22Q60 21 61 15M36 47Q29 46 28 39M64 47Q71 46 72 39M24 70Q16 69 15 62M76 70Q84 69 85 62",
		),
		fine(
			"M44 27L40 40M50 26L50 40M56 27L60 40M37 51L31 62M44 50L42 58M56 50L58 58M63 51L69 62M25 73L19 80M32 73L28 80M68 73L72 80M75 73L81 80M19 83L19 89M26 83L26 89M33 83L33 89M67 83L67 89M74 83L74 89M81 83L81 89M31 65L31 69M69 65L69 69M43 43L43 46M57 43L57 46",
		),
	],
} satisfies Record<string, Glyph>

export const TOWERING_WONDERS = { glyphs: GLYPHS }
