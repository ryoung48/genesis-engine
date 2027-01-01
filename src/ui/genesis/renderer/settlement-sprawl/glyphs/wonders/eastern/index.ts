import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import { WONDER_PENS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/wonders/pens"

const { arch, box, dome, eaves, onion, spire, taper } = SHAPES
const { wall, roof, dark, line, fine } = PARTS
const { oval, tree, rows } = WONDER_PENS

/** Roofs of a tall pagoda from the top down: how high each stands, and how wide. */
const STOREYS = Array.from({ length: 6 }, (_, k) => ({
	base: 25 + 11 * k,
	r: 13 + 2.8 * k,
}))

const GLYPHS = {
	giantStatue: [
		roof(oval({ cx: 50, cy: 27, rx: 21, ry: 23 })),
		wall(taper({ x: 12, top: 80, w: 76, base: 90, inset: 5 })),
		wall("M16 80Q12 68 30 66L70 66Q88 68 84 80Z"),
		wall("M33 69Q28 44 42 39L58 39Q72 44 67 69Z"),
		wall(oval({ cx: 50, cy: 27, rx: 11, ry: 13 })),
		wall(oval({ cx: 50, cy: 13, rx: 5, ry: 4 })),
		line(
			"M36 69Q50 76 64 69M44 69Q50 63 56 69M39 27L39 33M61 27L61 33M45 28L48 28M52 28L55 28M47 34Q50 36 53 34",
		),
		fine("M40 42Q48 54 62 60M46 40Q54 50 65 53M26 74L40 77M74 74L60 77"),
	],
	/** Towers like lotus buds over galleries on a stepped terrace, behind a moat. */
	templeMountain: [
		wall(spire({ cx: 33, base: 52, r: 5.5, h: 27 })),
		wall(spire({ cx: 67, base: 52, r: 5.5, h: 27 })),
		wall(spire({ cx: 50, base: 48, r: 9, h: 44 })),
		wall(taper({ x: 27, top: 47, w: 46, base: 61, inset: 3 })),
		wall(spire({ cx: 18, base: 66, r: 6.5, h: 31 })),
		wall(spire({ cx: 82, base: 66, r: 6.5, h: 31 })),
		roof("M12 65L18 59L82 59L88 65Z"),
		wall(box({ x: 11, top: 65, w: 78, base: 76 })),
		roof("M3 79L8 74L92 74L97 79Z"),
		wall(box({ x: 2, top: 79, w: 96, base: 90 })),
		wall("M43 90L46 48L54 48L57 90Z"),
		dark(arch({ cx: 50, base: 48, r: 2.5, h: 8 })),
		fine(
			`${rows({ from: 53, to: 88, by: 5, x: 44.5, w: 11 })}${rows({ from: 20, to: 38, by: 6, x: 43.5, w: 13 })}M29 36L37 36M28.5 43L37.5 43M63 36L71 36M62.5 43L71.5 43M13 48L23 48M12 55L24 55M77 48L87 48M76 55L88 55M16 67L16 74M22 67L22 74M28 67L28 74M34 67L34 74M40 67L40 74M60 67L60 74M66 67L66 74M72 67L72 74M78 67L78 74M84 67L84 74M8 82L8 88M15 82L15 88M22 82L22 88M29 82L29 88M36 82L36 88M64 82L64 88M71 82L71 88M78 82L78 88M85 82L85 88M92 82L92 88`,
		),
	],
	/** A great bell of a shrine that runs up into a spire, with small ones at its foot. */
	greatStupa: [
		wall(taper({ x: 15, top: 70, w: 70, base: 81, inset: 5 })),
		roof(
			"M22 70Q25 52 38 46Q45 41 46 26L49 4L51 4L54 26Q55 41 62 46Q75 52 78 70Z",
		),
		wall(taper({ x: 3, top: 80, w: 94, base: 90, inset: 4 })),
		...[10, 23, 77, 90].map((cx) => wall(spire({ cx, base: 81, r: 5, h: 22 }))),
		wall(box({ x: 42, top: 70, w: 16, base: 90 })),
		roof("M39 71L50 56L61 71Z"),
		dark(arch({ cx: 50, base: 90, r: 4, h: 14 })),
		line("M34 50L66 50M30 56L44 56M56 56L70 56M45 32L55 32M46 25L54 25"),
		fine(
			"M47.5 18L52.5 18M48 12L52 12M47 37L53 37M10 72L10 78M23 72L23 78M77 72L77 78M90 72L90 78M10 85L38 85M62 85L90 85",
		),
	],
	/** A white tomb under a swelling dome between four slim towers, with a pool before it. */
	marbleTomb: [
		...[6, 94].flatMap((cx) => [
			wall(box({ x: cx - 2.6, top: 27, w: 5.2, base: 74 })),
			roof(dome({ cx, base: 27, r: 3.6, h: 7 })),
			line(`M${cx - 4} 42L${cx + 4} 42M${cx - 4} 58L${cx + 4} 58`),
		]),
		roof(onion({ cx: 30, base: 42, r: 8, h: 16 })),
		roof(onion({ cx: 70, base: 42, r: 8, h: 16 })),
		wall(box({ x: 37, top: 32, w: 26, base: 42 })),
		wall(onion({ cx: 50, base: 33, r: 17, h: 30 })),
		wall("M17 74L17 48L23 41L77 41L83 48L83 74Z"),
		wall(box({ x: 37, top: 36, w: 26, base: 74 })),
		dark(arch({ cx: 50, base: 74, r: 8, h: 27 })),
		dark(
			[24, 31, 69, 76]
				.flatMap((cx) => [
					arch({ cx, base: 57, r: 2, h: 8 }),
					arch({ cx, base: 71, r: 2, h: 8 }),
				])
				.join(""),
		),
		wall(box({ x: 1, top: 74, w: 98, base: 79 })),
		wall("M45 80L55 80L60 92L40 92Z"),
		roof(
			`${tree({ x: 31, y: 90, r: 4 })}${tree({ x: 17, y: 90, r: 4 })}${tree({ x: 69, y: 90, r: 4 })}${tree({ x: 83, y: 90, r: 4 })}`,
		),
		fine("M50 3L50 0M47 84L53 84M45 88L55 88M40 38L60 38M39 25Q50 29 61 25"),
	],
	/** A slender pagoda of many storeys, hung with bells. */
	greatPagoda: [
		wall(taper({ x: 18, top: 84, w: 64, base: 90, inset: 3 })),
		wall(taper({ x: 32, top: 20, w: 36, base: 85, inset: 8 })),
		...STOREYS.toReversed().map(({ base, r }) =>
			roof(eaves({ cx: 50, base, r, h: 6.5, ridge: 0.55 * r })),
		),
		line("M50 17L50 3M46 13L54 13M47 9.5L53 9.5M48 6L52 6"),
		dark(
			STOREYS.slice(0, -1)
				.map(({ base }) =>
					box({ x: 48, top: base + 2.6, w: 4, base: base + 6 }),
				)
				.join(""),
		),
		fine(
			STOREYS.map(
				({ base, r }) =>
					`M${50 - r} ${base - 3}L${50 - r} ${base + 1}M${50 + r} ${base - 3}L${50 + r} ${base + 1}`,
			).join(""),
		),
	],
	/** A huge gate of timber standing in the tide. */
	seaGate: [
		...[14, 30, 70, 86].map((x) =>
			wall(taper({ x: x - 2.5, top: 54, w: 5, base: 85, inset: 0.5 })),
		),
		line("M14 62L30 62M70 62L86 62M14 72L30 72M70 72L86 72"),
		wall(taper({ x: 23, top: 27, w: 12, base: 87, inset: 2 })),
		wall(taper({ x: 65, top: 27, w: 12, base: 87, inset: 2 })),
		wall(box({ x: 14, top: 38, w: 72, base: 45 })),
		wall(box({ x: 45, top: 26, w: 10, base: 39 })),
		wall("M6 21Q50 30 94 21L91 30Q50 36 9 30Z"),
		roof("M1 13Q50 25 99 13L96 22Q50 31 4 22Z"),
		line(
			"M3 88Q9 84 15 88Q21 92 27 88M37 89Q43 85 49 89Q55 93 61 89M73 88Q79 84 85 88Q91 92 97 88",
		),
		fine("M28 48L27 82M71 48L72 82M49 29L49 36M8 94L20 94M52 95L66 95"),
	],
	/** A tower wound round by the ramp that climbs it. */
	spiralMinaret: [
		wall(box({ x: 42, top: 8, w: 16, base: 22 })),
		roof(dome({ cx: 50, base: 9, r: 8, h: 7 })),
		wall("M36 20L64 24L66 38L34 34Z"),
		wall("M31 33L69 38L72 53L28 47Z"),
		wall("M25 46L75 53L79 69L21 62Z"),
		wall("M19 61L81 69L84 80L16 80Z"),
		wall(box({ x: 6, top: 79, w: 88, base: 90 })),
		wall("M44 90L47 79L57 79L62 90Z"),
		dark(arch({ cx: 50, base: 21, r: 3, h: 9 })),
		line("M35 31L65 35M30 43L71 49M23 58L77 65"),
		fine(
			"M14 82L14 88M22 82L22 88M30 82L30 88M38 82L38 88M68 82L68 88M76 82L76 88M84 82L84 88M47 86L60 86M48 82L58 82M58 27L58 33M62 41L63 47M67 56L69 63M72 72L73 78",
		),
	],
	/** A rider of bronze on a great round base. */
	horseman: [
		wall(taper({ x: 8, top: 78, w: 84, base: 90, inset: 5 })),
		wall(taper({ x: 18, top: 66, w: 64, base: 79, inset: 3 })),
		line("M76 36Q88 34 87 54"),
		wall(
			"M28 66L29 52L27 41L21 30L12 34L9 29L17 18L22 14L24 9L27 13Q34 20 38 32L66 32Q77 32 76 44L74 53L77 66L70 66L66 54L60 47L44 48L38 53L36 66ZM38 53L30 58",
		),
		wall("M46 30L45 40L40 50L46 52L53 41L57 30Z"),
		wall("M44 14L58 14L60 33L43 33Z"),
		wall("M45 17L33 25L35 29L47 24Z"),
		wall(oval({ cx: 51, cy: 8, rx: 5, ry: 5.5 })),
		roof("M45 7Q51 -3 57 7Z"),
		line("M58 15L70 2M35 27L22 25M46 27L58 27"),
		fine(
			"M27 15Q32 22 35 31M70 36Q73 42 71 50M20 19L21 20M25 68L25 77M36 68L36 77M50 68L50 77M64 68L64 77M75 68L75 77M14 84L86 84",
		),
	],
} satisfies Record<string, Glyph>

export const EASTERN_WONDERS = { glyphs: GLYPHS }
