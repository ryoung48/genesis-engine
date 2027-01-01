import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { arch, box, dome, hip, taper } = SHAPES
const { wall, roof, dark, line, fine, oval } = PARTS

const WAVES =
	"M3 90Q9 85 15 90Q22 94 29 90M36 91Q43 86 50 91Q57 95 64 91M71 90Q78 85 84 90Q91 94 97 90"

const GLYPHS = {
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
	/** A winged dragon of bronze, perched on a great column with its tail wound about it. */
	dragonPillar: [
		roof("M50 42Q42 20 54 3Q68 -1 82 3Q73 9 74 19Q66 20 64 40Z"),
		wall(taper({ x: 26, top: 84, w: 52, base: 91, inset: 3 })),
		wall(taper({ x: 39, top: 67, w: 26, base: 85, inset: 1 })),
		wall(taper({ x: 30, top: 61, w: 44, base: 68, inset: -3 })),
		dark("M30 20L9 23L12 33L30 29Z"),
		wall("M33 25Q22 27 13 30L10 33Q15 36 23 35Q33 34 37 30Z"),
		wall("M37 14L44 10L44 18L50 17L48 25L54 26L51 33L57 35L53 41L42 32Z"),
		wall(
			"M4 21Q5 16 9 17L11 13L14 16Q18 15 20 11L25 9Q38 9 43 21Q46 33 54 38Q71 42 73 61L35 61Q25 54 29 44Q34 35 32 29Q29 23 23 23L19 27L17 24L13 28L11 25L7 26Q3 25 4 21Z",
		),
		wall("M25 10Q36 9 46 1Q44 11 34 16Z"),
		roof(
			"M52 45Q51 22 63 9Q81 4 99 13Q90 21 94 33Q84 33 84 46Q73 43 66 52Q58 54 52 45Z",
		),
		wall("M50 47Q49 22 61 9L61 3L66 9Q56 26 58 47Z"),
		wall(
			"M50 64L52 59L58 57Q50 48 60 44Q74 45 73 58L66 62L62 60L60 65L57 61L54 65Z",
		),
		wall(
			"M35 43Q45 43 42 52L41 59L42 64L38 61L36 65L33 61L29 64L30 59L35 54Q32 49 35 43Z",
		),
		wall(
			"M71 53Q85 60 79 70Q71 79 45 80Q35 80 30 77L30 71L19 76L28 86L30 81Q36 85 48 85Q79 83 85 70Q88 55 73 47Z",
		),
		line("M17 17L24 16M65 10Q84 18 94 33M65 11Q79 26 84 46M64 12Q69 32 67 51"),
		dark("M18 18L24 17L22 20Z"),
		fine(
			"M6 20L8 20M35 29L40 27M34 35L40 33M31 41L36 39M29 47L33 47M29 53L32 53M44 27L46 29M46 36L48 38M44 46L47 47M60 12Q70 8 78 5M62 49L65 50M66 52L69 53M46 70L46 77M52 70L52 77M58 70L58 76M81 62L85 62M77 73L80 76M65 78L67 82M53 80L53 84M41 80L40 84M32 87L72 87",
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
} satisfies Record<string, Glyph>

export const FABLED_WONDERS = { glyphs: GLYPHS }
