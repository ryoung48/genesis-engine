import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import { WONDER_PENS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/wonders/pens"

const { arch, box, cone, hip, taper } = SHAPES
const { wall, roof, dark, line, fine } = PARTS
const { oval, rows } = WONDER_PENS

const GLYPHS = {
	/** A tree as tall as a hill, with a shrine among its roots and lamps in its boughs. */
	worldTree: [
		roof(
			"M30 50Q16 54 12 44Q0 42 6 31Q4 19 18 19Q22 7 36 10Q46 -1 58 7Q72 3 77 14Q92 14 91 27Q101 36 91 43Q88 54 74 50Q62 57 50 51Q40 57 30 50Z",
		),
		wall(
			"M40 52Q46 66 38 78Q30 88 14 90L34 90L42 84L44 90L58 90L60 84L68 90L88 90Q70 87 63 78Q56 66 62 52L56 44L53 52L50 42L46 52L42 42Z",
		),
		line(
			"M44 46Q36 40 30 42M58 46Q66 38 74 40M50 44Q50 34 46 28M54 40Q60 32 60 24M30 42Q24 38 20 40M74 40Q80 36 84 38",
		),
		roof(
			"M32 46Q34 36 44 40Q51 34 58 40Q69 37 70 47Q64 54 57 49Q51 55 45 49Q37 54 32 46Z",
		),
		wall(box({ x: 45, top: 76, w: 12, base: 90 })),
		roof(hip({ cx: 51, base: 77, r: 9, h: 7, ridge: 3 })),
		dark(arch({ cx: 51, base: 90, r: 3, h: 9 })),
		fine(
			"M12 30Q17 25 23 28M28 20Q34 15 40 19M50 13Q56 9 62 13M70 22Q76 18 82 22M78 32Q83 28 88 32M34 32Q39 28 44 31M64 32Q69 28 74 31M16 46Q20 43 25 46M78 46Q82 43 86 45M46 58Q49 66 46 73M57 58Q54 66 57 73M26 86L34 84M74 86L67 83",
		),
	],
	/** The skull and ribs of a beast that no one has ever seen alive. */
	giantBones: [
		line("M92 88Q99 80 96 72"),
		...[84, 74, 63, 52].flatMap((x, k) => {
			const h = 32 + 7 * k
			return [
				wall(
					`M${x + 3} 90Q${x + 13} ${90 - 0.75 * h} ${x - 4} ${90 - h}L${x - 6} ${94 - h}Q${x + 6} ${90 - 0.7 * h} ${x - 2} 90Z`,
				),
			]
		}),
		wall("M36 40Q52 30 66 41Q80 52 92 70L89 73Q76 57 63 47Q51 38 37 47Z"),
		wall(
			"M4 76Q6 62 18 56Q20 40 34 38Q48 42 46 58Q44 70 32 74L28 84L22 80L18 86L13 80L8 84Z",
		),
		dark(`${oval({ cx: 32, cy: 55, rx: 5, ry: 5.5 })}M12 68L17 65L16 71Z`),
		wall("M10 90Q24 86 38 76L42 82Q30 92 12 94Z"),
		wall("M36 42L44 24L46 40Z"),
		fine(
			"M24 50Q28 44 36 44M20 62Q26 64 30 68M44 37L46 42M52 36L52 42M60 38L58 43M68 45L65 49M76 53L72 56M84 61L80 65M18 88L20 84M25 86L27 82M32 83L34 79",
		),
	],
	/** A hand of weathered stone that reaches up out of the earth. */
	stoneHand: [
		wall(
			"M29 90L33 62L28 44L26 24Q26 18 31 18Q36 18 37 24L40 42L41 60L66 58L67 90Z",
		),
		wall("M40 52L39 14Q39 8 44.5 8Q50 8 50 14L51 52Z"),
		wall("M51 52L53 17Q54 11 59 12Q64 13 63 19L62 54Z"),
		wall("M62 56L66 30Q67 25 71.5 26Q76 27 75 33L72 62L67 76Z"),
		wall("M33 54Q50 46 70 56Q72 70 66 80L65 90L31 90L30 76Z"),
		wall("M32 62L17 46Q12 41 16 37.5Q20 34 25 39L40 55Q46 66 38 74Z"),
		roof("M6 90Q18 78 32 84Q48 76 64 84Q82 78 95 90Z"),
		fine(
			"M30 30L36 29M41 24L48 24M41 36L49 36M55 28L61 29M54 39L61 40M67 41L73 42M46 62Q56 60 64 66M44 72Q52 70 58 76M20 42L23 40M28 24L34 23M42 13L47 13M16 87L20 84M40 86L44 83M74 86L80 84",
		),
	],
	/** A statue sunk to its chest in the ground, still looking out. */
	buriedGiant: [
		wall("M8 90Q10 66 32 62L68 62Q90 66 92 90Z"),
		wall("M38 50L62 50L64 66Q50 74 36 66Z"),
		wall("M30 20Q50 10 70 20L69 40Q67 54 50 60Q33 54 31 40Z"),
		roof("M26 24L30 8L38 15L44 3L50 12L56 3L62 15L70 8L74 24Q50 14 26 24Z"),
		roof("M2 90Q12 82 24 85Q36 78 50 83Q66 78 76 84Q88 80 98 90Z"),
		dark("M37 31L46 33L45 36L38 35ZM63 31L54 33L55 36L62 35Z"),
		line("M50 30L47 44L53 44M42 50Q50 47 58 50"),
		fine(
			"M36 28Q41 26 46 29M64 28Q59 26 54 29M66 20L62 30L66 36M62 30L58 28M24 70Q34 74 46 73M76 70Q66 74 54 73M50 74L50 80M14 88L18 86M40 86L45 84M84 88L88 86",
		),
	],
	/** Rings of bronze that turn with the heavens, on a stepped base. */
	armillary: [
		wall(taper({ x: 12, top: 80, w: 76, base: 90, inset: 4 })),
		wall(taper({ x: 24, top: 72, w: 52, base: 81, inset: 3 })),
		wall("M30 72L40 56L45 58L40 72ZM70 72L60 56L55 58L60 72Z"),
		wall(
			`${oval({ cx: 50, cy: 36, rx: 34, ry: 33 })}${oval({ cx: 50, cy: 36, rx: 28.5, ry: 27.5 })}`,
		),
		line(
			`${oval({ cx: 50, cy: 36, rx: 12, ry: 28 })}${oval({ cx: 50, cy: 36, rx: 28, ry: 9 })}M28 61L72 11`,
		),
		line("M23 24Q50 50 77 50M23 30Q48 56 74 54"),
		roof(oval({ cx: 50, cy: 36, rx: 7, ry: 7 })),
		roof("M72 11L79 3L76 15Z"),
		fine(
			"M50 3L50 8M50 64L50 69M16 36L21 36M79 36L84 36M26 12L30 16M70 56L74 60M26 60L30 56M20 86L80 86M32 76L68 76",
		),
	],
	/** A bell larger than a house, hung from a frame of whole trunks. */
	greatBell: [
		wall(taper({ x: 2, top: 84, w: 96, base: 90, inset: 2 })),
		wall("M8 84L20 18L27 18L17 84ZM92 84L80 18L73 18L83 84Z"),
		wall(box({ x: 12, top: 24, w: 76, base: 32 })),
		roof("M4 20Q18 14 24 5L76 5Q82 14 96 20Z"),
		line("M45 32L45 39M55 32L55 39M50 32L50 39"),
		wall(
			"M40 38Q50 34 60 38Q67 42 68 56Q69 68 77 75L23 75Q31 68 32 56Q33 42 40 38Z",
		),
		dark(oval({ cx: 50, cy: 75, rx: 26, ry: 3.5 })),
		roof("M31 58L69 58L70.5 65L29.5 65Z"),
		wall("M80 52L99 48L99 54L80 58Z"),
		fine(
			"M36 46L64 46M38 50Q50 54 62 50M36 61.5L40 61.5M46 61.5L50 61.5M56 61.5L60 61.5M34 7L32 18M44 7L43 19M56 7L57 19M66 7L68 18M88 32L88 51M94 30L94 49M27 71L73 71",
		),
	],
	/** A fire that has never gone out, in a bowl on four great pillars. */
	eternalFlame: [
		roof(
			"M50 1Q50 11 58 15Q66 20 64 30Q71 27 69 20Q79 32 70 43L30 43Q21 32 32 20Q31 28 37 29Q36 18 44 14Q50 10 50 1Z",
		),
		wall("M50 20Q59 30 55 43L45 43Q40 32 50 20Z"),
		wall("M17 42L83 42Q80 56 64 59L36 59Q20 56 17 42Z"),
		wall(taper({ x: 8, top: 80, w: 84, base: 90, inset: 3 })),
		...[21, 69].map((x) => wall(box({ x, top: 54, w: 10, base: 81 }))),
		wall(box({ x: 43, top: 59, w: 14, base: 81 })),
		wall(taper({ x: 16, top: 73, w: 68, base: 81, inset: 2 })),
		dark("M44 80L46 73L54 73L56 80Z"),
		fine(
			"M24 48L76 48M30 53L70 53M25 59L25 71M73 59L73 71M50 62L50 71M14 85L86 85M12 12L16 18M88 12L84 18M5 28L13 29M95 28L87 29",
		),
	],
	/** Pillars of clear crystal that grew here before the town did. */
	crystalSpires: [
		wall("M58 88L66 34L74 24L82 36L76 88Z"),
		wall("M16 88L14 46L21 36L30 46L36 88Z"),
		wall("M34 88L38 18L50 2L60 20L64 88Z"),
		roof("M50 2L60 20L64 88L50 88L48 22Z"),
		roof("M74 24L82 36L76 88L71 88L73 38Z"),
		roof("M21 36L30 46L36 88L26 88L22 48Z"),
		wall("M3 88L2 66L8 58L15 67L20 88Z"),
		wall("M78 88L86 58L93 52L98 62L94 88Z"),
		wall("M44 90L48 64L55 56L61 66L62 90Z"),
		roof("M55 56L61 66L62 90L55 90L54 67Z"),
		roof("M4 90Q14 82 30 85Q48 80 66 85Q84 82 97 90Z"),
		line(
			"M38 18L48 22L60 20M66 34L73 38L82 36M14 46L22 48L30 46M48 64L54 67L61 66M2 66L8 68L15 67M86 58L92 62L98 62",
		),
		fine(
			"M8 68L9 82M92 62L89 80M42 30L41 50M68 46L66 60M17 54L18 66M33 10L29 5M66 12L70 7M88 42L93 38",
		),
	],
	/** A palace wound like the shell of a sea snail. */
	shellPalace: [
		wall(
			"M10 90Q4 62 18 48Q22 30 38 24Q40 10 52 2Q56 14 66 24Q82 34 84 52Q96 68 90 90Z",
		),
		roof("M18 48Q50 62 84 52Q90 60 91.5 70Q48 82 8 66Q11 55 18 48Z"),
		roof("M38 24Q52 32 66 24Q75 30 79.5 38Q50 48 24.5 36Q30 28 38 24Z"),
		roof("M45 9Q52 13 56.5 11Q60 18 66 24Q52 32 38 24Q40 15 45 9Z"),
		line("M52 2Q50 6 53 11"),
		dark(arch({ cx: 50, base: 90, r: 7, h: 17 })),
		dark(
			[
				[22, 88],
				[34, 89],
				[66, 89],
				[78, 88],
			]
				.map(([cx, base]) => arch({ cx, base, r: 2.8, h: 9 }))
				.join(""),
		),
		dark(
			[
				[32, 52],
				[44, 55],
				[57, 55],
				[70, 52],
			]
				.map(([cx, base]) => arch({ cx, base, r: 2.3, h: 7 }))
				.join(""),
		),
		fine(
			"M26 53L20 67M40 57L37 73M52 58L52 75M64 57L67 74M76 54L82 71M36 27L31 38M46 29L44 42M57 29L59 42M67 27L73 39M46 14L44 24M54 14L58 25",
		),
	],
	/** Two towers joined by a bridge high over the roofs. */
	skyBridge: [
		wall("M22 48Q50 30 78 48L78 41Q50 23 22 41Z"),
		line(
			"M30 37L30 43M38 33L38 39M46 31L46 37M54 31L54 37M62 33L62 39M70 37L70 43",
		),
		wall(taper({ x: 6, top: 24, w: 26, base: 90, inset: 4 })),
		wall(taper({ x: 68, top: 24, w: 26, base: 90, inset: 4 })),
		wall(box({ x: 7, top: 18, w: 24, base: 26 })),
		wall(box({ x: 69, top: 18, w: 24, base: 26 })),
		roof(cone({ cx: 19, base: 19, r: 12, h: 17 })),
		roof(cone({ cx: 81, base: 19, r: 12, h: 17 })),
		roof(hip({ cx: 50, base: 30, r: 9, h: 9, ridge: 3 })),
		dark(
			[19, 81]
				.flatMap((cx) => [
					arch({ cx, base: 90, r: 5, h: 15 }),
					arch({ cx, base: 47, r: 3, h: 9 }),
					arch({ cx, base: 64, r: 2, h: 7 }),
				])
				.join(""),
		),
		line("M9 69L29 69M71 69L91 69M10 52L28 52M72 52L90 52"),
		fine(
			"M12 21L12 24M19 21L19 24M26 21L26 24M74 21L74 24M81 21L81 24M88 21L88 24M36 41L36 46M44 38L44 42M56 38L56 42M64 41L64 46",
		),
	],
	/** A serpent of bronze that breaches around the harbour mouth. */
	seaSerpent: [
		wall(
			"M76 88Q74 66 84 66Q94 66 92 84L97 74L99 88L91 92L85 88Q86 76 84 76Q82 76 83 88Z",
		),
		wall("M40 88Q38 52 56 52Q74 52 72 88L63 88Q65 64 56 64Q48 64 49 88Z"),
		wall(
			"M12 88Q8 64 20 48Q28 36 22 28L8 32L3 25L16 12Q26 4 36 12Q46 24 36 46Q24 66 26 88Z",
		),
		roof(
			"M22 9L26 -1L30 9L38 4L36 14L46 14L39 22L48 27L40 31L45 39L37 42Q46 24 36 12Q30 7 22 9Z",
		),
		dark(oval({ cx: 22, cy: 17, rx: 2.2, ry: 2.2 })),
		line("M8 32L17 26L24 27M5 26L8 24"),
		roof("M50 53L53 44L58 52L64 47L65 55L71 54L70 62Q66 51 50 53Z"),
		line(
			"M3 90Q9 85 15 90Q22 94 29 90M35 90Q42 85 49 90Q56 94 63 90Q69 86 75 90Q82 94 89 90",
		),
		fine(
			"M17 60L27 64M14 70L25 73M13 80L25 82M24 48L34 52M29 36L38 39M42 72L49 74M41 80L49 82M64 72L71 70M64 80L72 79M46 60L51 66M62 65L67 59M10 95L22 95M66 95L80 95",
		),
	],
	/** A blade of stone that tells the hour across a whole square. */
	greatSundial: [
		wall(oval({ cx: 50, cy: 74, rx: 48, ry: 17 })),
		roof(oval({ cx: 50, cy: 72, rx: 40, ry: 13 })),
		dark("M50 78L86 69L84 74Z"),
		wall("M30 74L56 6L62 8L62 80L54 82Z"),
		roof("M56 6L62 8L62 80L54 82Z"),
		...[
			[7, 70],
			[20, 84],
			[38, 91],
			[62, 91],
			[80, 84],
			[93, 70],
		].map(([cx, base]) =>
			wall(taper({ x: cx - 3, top: base - 14, w: 6, base, inset: 0.8 })),
		),
		fine(
			`${rows({ from: 30, to: 30, by: 1, x: 47.5, w: 8 })}${rows({ from: 42, to: 42, by: 1, x: 43, w: 12 })}${rows({ from: 54, to: 54, by: 1, x: 38.5, w: 16 })}${rows({ from: 66, to: 66, by: 1, x: 34, w: 20 })}M18 66L26 69M17 74L25 74M82 66L75 69M70 82L66 79M36 82L39 79`,
		),
	],
} satisfies Record<string, Glyph>

export const INVENTED_WONDERS = { glyphs: GLYPHS }
