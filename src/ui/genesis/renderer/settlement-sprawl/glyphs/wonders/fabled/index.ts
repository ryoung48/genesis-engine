import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { arch, box, dome, eaves, hip, taper } = SHAPES
const { wall, roof, dark, line, fine, oval } = PARTS

const WAVES =
	"M3 90Q9 85 15 90Q22 94 29 90M36 91Q43 86 50 91Q57 95 64 91M71 90Q78 85 84 90Q91 94 97 90"

const GLYPHS = {
	/** A turtle of stone, as big as a hill, with a temple on its back. */
	turtleTemple: [
		wall("M78 74Q92 72 98 80Q92 84 80 82Z"),
		wall("M25 74L17 91L36 91L41 78ZM63 78L68 91L87 91L79 74Z"),
		wall("M24 72Q14 74 8 66Q0 60 4 50Q10 42 20 46Q28 50 28 60L34 66Z"),
		roof("M18 73Q20 46 52 44Q84 46 88 73Q54 83 18 73Z"),
		wall("M14 71Q52 83 92 71L90 77Q52 89 16 77Z"),
		line(
			"M44 50L62 50L70 62L60 74L44 74L34 62ZM34 62L21 66M44 74L42 81M60 74L63 81M70 62L86 66M44 50L41 46M62 50L66 47",
		),
		dark(oval(12, 53, 2, 2.4)),
		line("M4 60Q9 62 14 59"),
		wall(box({ x: 41, top: 32, w: 24, base: 47 })),
		roof(eaves({ cx: 53, base: 34, r: 19, h: 10, ridge: 8 })),
		wall(box({ x: 46, top: 17, w: 14, base: 25 })),
		roof(eaves({ cx: 53, base: 19, r: 13, h: 11, ridge: 3 })),
		line("M53 8L53 2"),
		dark(arch({ cx: 53, base: 47, r: 3, h: 9 })),
		fine(
			"M45 37L45 44M61 37L61 44M24 85L23 89M30 86L30 89M73 86L74 89M79 85L80 89M22 52L26 56M19 56L24 61",
		),
	],
	/** A sword too long for any man, driven into the ground to its middle. */
	giantSword: [
		wall("M39 30L61 30L58 90L42 90Z"),
		roof("M50 30L61 30L58 90L50 90Z"),
		wall("M16 34Q16 24 30 20L70 20Q84 24 84 34Q76 28 62 30L38 30Q24 28 16 34Z"),
		wall(box({ x: 45.5, top: 6, w: 9, base: 19 })),
		roof(oval(50, 4.5, 6, 4)),
		wall("M6 90Q14 78 26 84Q34 72 44 82L50 88L57 80Q68 74 74 84Q86 78 95 90Z"),
		dark(oval(50, 24, 3, 3)),
		line("M50 34L50 74"),
		fine(
			"M46 10L54 8M46 14L54 12M28 22L40 24M60 24L72 22M45 46L48 48M54 58L56 55M22 87L30 84M38 84L40 80M62 84L68 81M78 88L84 86",
		),
	],
	/** A flight of steps that climbs to a gate with nothing behind it. */
	skyStair: [
		wall(
			"M4 90L4 82L14 82L14 74L24 74L24 66L34 66L34 58L44 58L44 50L54 50L54 42L64 42L64 34L96 34L96 90Z",
		),
		roof("M84 34L96 34L96 90L84 90Z"),
		...[67, 87].map((x) => wall(box({ x, top: 10, w: 6, base: 34 }))),
		wall(box({ x: 62, top: 4, w: 36, base: 11 })),
		dark(
			[
				[30, 90, 15],
				[50, 90, 27],
				[72, 90, 42],
			]
				.map(([cx, base, h]) => arch({ cx, base, r: 6.5, h }))
				.join(""),
		),
		fine(
			"M8 86L20 86M18 78L30 78M28 70L40 70M38 62L50 62M48 54L60 54M58 46L80 46M68 38L82 38M88 42L93 42M87 54L92 54M88 66L93 66M87 78L92 78M73 18L70 22M76 25L83 23M77 16L82 17",
		),
	],
	/** A stone face whose open mouth is a gate. */
	greatMask: [
		roof("M12 30Q8 8 24 14Q30 -2 42 9Q50 -3 58 9Q70 -2 76 14Q92 8 88 30Z"),
		wall("M10 28Q50 14 90 28L92 62Q88 82 78 90L22 90Q12 82 8 62Z"),
		wall("M8 40Q0 42 2 54Q3 64 10 62ZM92 40Q100 42 98 54Q97 64 90 62Z"),
		dark("M20 42Q31 32 43 43Q32 51 20 42ZM57 43Q69 32 80 42Q68 51 57 43Z"),
		wall("M45 38L55 38L60 60Q50 66 40 60Z"),
		dark("M26 90Q24 68 50 68Q76 68 74 90Z"),
		wall(
			"M33 73L40 70L39 77L35 78ZM44 69.5L56 69.5L55 76L45 76ZM60 70L67 73L65 78L61 77Z",
		),
		line("M16 36Q30 24 44 36M56 36Q70 24 84 36"),
		fine(
			"M24 16L26 24M42 11L43 20M58 11L57 20M76 16L74 24M14 64Q18 72 22 84M86 64Q82 72 78 84M18 56Q26 52 34 58M66 58Q74 52 82 56M46 24L50 28L54 24M4 50L8 52M96 50L92 52",
		),
	],
	/** A ring of stone that stands on its edge, and no one knows why. */
	stoneRing: [
		wall(taper({ x: 8, top: 82, w: 84, base: 90, inset: 4 })),
		wall(
			"M50 2A40 41 0 0 1 50 84A40 41 0 0 1 50 2ZM50 16A26 27 0 0 0 50 70A26 27 0 0 0 50 16Z",
		),
		wall(taper({ x: 26, top: 74, w: 48, base: 83, inset: 3 })),
		line(
			"M50 2L50 16M76 11L67 22M90 38L76 40M82 67L70 58M24 11L33 22M10 38L24 40M18 67L30 58",
		),
		dark(
			`${oval(63, 11, 2, 2)}${oval(83, 26, 2, 2)}${oval(83, 52, 2, 2)}${oval(37, 11, 2, 2)}${oval(17, 26, 2, 2)}${oval(17, 52, 2, 2)}`,
		),
		fine(
			"M20 86L80 86M38 78L62 78M68 72L64 68M32 72L36 68M60 6L58 9M88 46L84 46",
		),
	],
	/** A glass of sand that the town turns over once in a lifetime. */
	greatHourglass: [
		wall("M28 16L72 16Q72 36 55 48Q72 60 72 80L28 80Q28 60 45 48Q28 36 28 16Z"),
		roof("M33 29Q50 34 67 29Q63 39 52 46L48 46Q37 39 33 29Z"),
		roof("M30 80Q34 70 50 62Q66 70 70 80Z"),
		line("M50 46L50 62"),
		...[15, 78].map((x) => wall(box({ x, top: 14, w: 7, base: 82 }))),
		wall(taper({ x: 8, top: 80, w: 84, base: 90, inset: 2 })),
		wall(taper({ x: 10, top: 8, w: 80, base: 17, inset: 0 })),
		roof(dome({ cx: 50, base: 9, r: 16, h: 7 })),
		fine(
			"M34 20Q35 24 36 26M34 72Q34 66 38 60M18 24L18 74M82 24L82 74M16 12L84 12M14 85L86 85M44 74L46 74M54 72L56 72M50 76L52 76",
		),
	],
	/** A winged dragon of bronze on top of a great column. */
	dragonPillar: [
		wall(taper({ x: 22, top: 82, w: 56, base: 90, inset: 3 })),
		wall(taper({ x: 32, top: 75, w: 36, base: 83, inset: 2 })),
		wall(taper({ x: 40, top: 52, w: 20, base: 76, inset: 1 })),
		wall(taper({ x: 34, top: 45, w: 32, base: 53, inset: -3 })),
		roof("M52 32Q58 8 92 4Q84 12 88 20Q78 18 78 28Q68 26 62 38Z"),
		roof("M44 30Q36 8 6 6Q14 14 10 22Q20 20 21 29Q30 27 38 38Z"),
		wall(
			"M38 45Q34 32 44 24Q46 16 38 14L26 18L24 13L38 5Q50 3 53 14Q55 24 62 32Q68 40 62 45Z",
		),
		line("M62 44Q78 48 74 58Q70 66 64 60M40 6L44 -1M46 5L52 0"),
		dark(oval(40, 10, 1.6, 1.6)),
		fine(
			"M55 30Q66 16 84 10M60 32Q68 24 78 20M42 28Q32 16 14 11M38 31Q30 24 20 21M45 30Q50 32 54 30M43 36Q50 39 58 37M45 56L45 72M50 56L50 72M55 56L55 72M28 86L72 86",
		),
	],
	/** Mushrooms that grew taller than houses, and were hollowed out for living in. */
	giantMushrooms: [
		wall("M76 90Q80 74 76 58L88 58Q86 76 92 90Z"),
		roof("M62 62Q62 42 81 40Q99 42 99 62Q80 68 62 62Z"),
		wall("M8 90Q14 78 11 66L21 66Q20 78 26 90Z"),
		roof("M1 69Q2 52 16 51Q31 52 32 69Q16 74 1 69Z"),
		wall("M34 90Q42 66 38 38L58 38Q56 66 66 90Z"),
		roof("M10 42Q10 6 48 3Q88 6 88 42Q48 54 10 42Z"),
		wall("M10 42Q48 54 88 42Q78 52 62 53L34 53Q18 52 10 42Z"),
		dark(arch({ cx: 50, base: 90, r: 5, h: 15 })),
		dark(oval(48, 64, 2.6, 3)),
		dark(arch({ cx: 17, base: 90, r: 2.6, h: 8 })),
		wall(
			`${oval(34, 20, 6, 4.5)}${oval(58, 14, 5, 3.5)}${oval(70, 29, 6, 4.5)}${oval(48, 32, 4, 3)}`,
		),
		wall(
			`${oval(76, 52, 3.5, 2.5)}${oval(89, 55, 3, 2.3)}${oval(12, 61, 2.8, 2)}`,
		),
		fine(
			"M26 46L32 52M36 48L39 52M48 49L48 53M60 48L57 52M70 46L64 52M44 74L43 82M57 74L59 82M83 70L84 82M2 90L8 90M28 90L32 90M68 90L74 90",
		),
	],
	/** A great ship of timber that came to rest on a hilltop. */
	hillArk: [
		roof("M2 90Q16 64 36 68Q52 60 68 68Q88 66 98 90Z"),
		wall("M4 42Q50 56 97 38Q94 64 78 74L24 76Q8 64 4 42Z"),
		wall(box({ x: 22, top: 29, w: 56, base: 48 })),
		roof(hip({ cx: 50, base: 31, r: 34, h: 14, ridge: 22 })),
		wall(box({ x: 42, top: 11, w: 16, base: 18 })),
		roof(hip({ cx: 50, base: 12, r: 12, h: 8, ridge: 4 })),
		dark(
			[30, 40, 60, 70]
				.map((x) => box({ x: x - 2, top: 36, w: 4, base: 41 }))
				.join(""),
		),
		dark(box({ x: 45, top: 58, w: 10, base: 74 })),
		wall("M44 74L56 74L62 90L40 90Z"),
		line("M7 50Q50 64 94 48M12 60Q28 67 44 68M56 68Q76 66 90 58"),
		fine(
			"M34 19L30 29M44 19L42 29M56 19L58 29M66 19L70 29M43 79L58 79M42 84L60 84M14 84L20 78M26 82L31 76M70 80L75 85M82 78L87 84M20 55L21 62M34 59L34 66M66 59L66 66M80 55L79 62",
		),
	],
	/** A harp as tall as a tower that the wind plays. */
	windHarp: [
		wall(taper({ x: 10, top: 82, w: 80, base: 90, inset: 4 })),
		line(
			"M31 66L31 19M38 68L38 20M45 71L45 23M52 73L52 27M59 75L59 30M66 77L66 31",
		),
		wall("M18 82L16 20Q16 8 26 6L30 12Q24 14 24 22L27 82Z"),
		wall(
			"M22 9Q34 2 46 14Q60 28 78 20Q86 16 84 8Q94 14 88 24Q74 38 52 27Q40 16 26 18Z",
		),
		wall("M22 60L80 78L78 86L20 84Z"),
		wall("M76 24L84 24L82 82L74 82Z"),
		roof(oval(20, 8, 7, 7)),
		fine(
			"M20 28L20 56M79 32L78 74M40 14Q56 30 74 26M30 68L70 80M92 36Q96 34 99 37M92 46Q96 44 99 47M4 34Q7 32 11 35M4 46Q7 44 11 47M20 86L80 86",
		),
	],
	/** A palace built as a flower that opens on the water. */
	lotusPalace: [
		wall("M50 12Q36 30 36 60L64 60Q64 30 50 12Z"),
		wall(
			"M30 20Q20 40 32 66L50 66Q48 36 30 20ZM70 20Q80 40 68 66L50 66Q52 36 70 20Z",
		),
		wall(
			"M12 36Q10 60 32 74L48 74Q40 48 12 36ZM88 36Q90 60 68 74L52 74Q60 48 88 36Z",
		),
		roof("M50 30Q36 46 38 76L62 76Q64 46 50 30Z"),
		roof(
			"M1 58Q10 80 34 84L46 80Q30 62 1 58ZM99 58Q90 80 66 84L54 80Q70 62 99 58Z",
		),
		wall("M12 78L88 78Q84 89 72 89L28 89Q16 89 12 78Z"),
		dark(arch({ cx: 50, base: 79, r: 5.5, h: 18 })),
		line(WAVES),
		fine(
			"M50 18L50 27M34 30Q40 44 42 54M66 30Q60 44 58 54M20 44Q32 56 38 68M80 44Q68 56 62 68M12 64Q24 70 36 78M88 64Q76 70 64 78M22 83L78 83M50 8L50 2M42 10L38 5M58 10L62 5",
		),
	],
	/** Arms of stone that reach up around the harbour from something below. */
	krakenArms: [
		wall(
			"M70 88Q66 66 78 54Q88 42 80 32Q72 26 68 34Q66 40 72 42L68 47Q58 42 61 32Q66 20 80 23Q96 28 91 46Q88 56 82 64Q78 74 82 88Z",
		),
		wall(
			"M34 88Q46 60 40 40Q34 20 48 8Q62 0 68 12Q70 22 60 24Q53 24 54 17L60 17Q62 11 55 12Q46 18 51 36Q58 62 52 88Z",
		),
		wall(
			"M8 88Q6 72 14 62Q22 52 16 44Q10 40 8 46L2 44Q6 34 16 36Q28 42 25 56Q20 66 20 72Q19 80 22 88Z",
		),
		dark(
			[
				[46, 78, 2.4],
				[48, 68, 2.3],
				[47, 58, 2.2],
				[45, 48, 2],
				[43, 38, 1.8],
				[44, 28, 1.6],
				[76, 78, 2],
				[77, 68, 1.9],
				[82, 58, 1.8],
				[87, 48, 1.7],
				[87, 38, 1.5],
				[14, 80, 1.8],
				[15, 71, 1.7],
				[20, 60, 1.5],
				[21, 50, 1.4],
			]
				.map(([x, y, r]) => oval(x, y, r, r))
				.join(""),
		),
		line(WAVES),
		fine("M8 95L20 95M44 96L58 96M78 95L90 95M38 82L42 80M70 80L72 78"),
	],
} satisfies Record<string, Glyph>

export const FABLED_WONDERS = { glyphs: GLYPHS }
