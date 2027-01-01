import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { arch, battlement, box, cone, dome } = SHAPES
const { wall, roof, line, fine, dark } = PARTS

/** What travellers and monks meet on their way, and the ground that it stands on. */
const GLYPHS = {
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
	knoll: [
		wall("M3 92Q16 74 34 69Q50 65 66 69Q84 74 97 92Z"),
		fine("M70 74L82 88M78 76L90 90M62 74L72 88M20 84L26 80M34 78L40 75"),
	],
	/** Steep rock with a flat top and a path up to it. */
	crag: [
		wall(
			"M2 90L9 74L16 70L17 58L26 54L31 41L40 38L66 39L74 46L77 57L87 62L89 75L98 90Z",
		),
		roof("M66 39L74 46L77 57L87 62L89 75L98 90L82 90L76 76L68 68L70 54Z"),
		line("M36 90Q52 84 46 76Q36 68 46 60Q56 54 50 42"),
		fine(
			"M26 54L28 64M16 70L21 78M34 46L36 54M12 82L10 88M60 46L61 56M58 66L60 78M64 80L66 88M24 72L25 84",
		),
	],
	/** A great stone hut like a beehive. */
	cell: [
		wall("M16 90Q18 46 50 34Q82 46 84 90Z"),
		dark(arch({ cx: 47, base: 90, r: 10, h: 26 })),
		fine("M21 74L33 74M62 74L80 74M29 58L42 58M52 58L72 58M40 46L60 46"),
	],
	tree: [
		line("M50 90L50 62"),
		wall(
			"M28 68Q14 58 25 46Q25 30 41 30Q52 18 64 32Q80 34 76 49Q86 62 70 68Q50 76 28 68Z",
		),
		fine("M62 40L68 58M56 48L62 64M36 42L42 38"),
	],
	garden: [
		wall("M5 90L18 60L84 60L96 90Z"),
		line("M14 82L88 82M17 74L86 74M20 66L83 66M50 60L50 90"),
	],
	/** A tall house with upper floors that jut out, for travellers to sleep in. */
	tavern: [
		wall(box({ x: 62, top: 6, w: 11, base: 26 })),
		wall(box({ x: 21, top: 56, w: 58, base: 90 })),
		wall(box({ x: 15, top: 36, w: 70, base: 60 })),
		roof("M9 38L25 14L75 14L91 38Z"),
		line(
			"M32 38L32 59M50 38L50 59M68 38L68 59M32 59L50 38M50 38L68 59M28 68L36 68M64 68L72 68",
		),
		dark(arch({ cx: 50, base: 90, r: 7, h: 20 })),
		fine("M34 18L27 34M46 18L43 34M58 18L60 34M70 18L76 34"),
	],
	stable: [
		wall(box({ x: 9, top: 62, w: 82, base: 90 })),
		dark(
			`${box({ x: 18, top: 70, w: 17, base: 90 })}${box({ x: 42, top: 70, w: 17, base: 90 })}${box({ x: 66, top: 70, w: 17, base: 90 })}`,
		),
		roof("M3 64L16 42L84 42L97 64Z"),
		fine("M26 46L20 60M42 46L40 60M58 46L60 60M74 46L80 60"),
	],
	tent: [
		line("M50 40L50 28M6 90L1 96M94 90L99 96"),
		wall(cone({ cx: 50, base: 90, r: 44, h: 52 })),
		dark("M40 90L50 60L60 90Z"),
		fine("M62 58L78 86M58 54L68 74M36 62L24 84"),
	],
	/** A walled court for caravans, with a view over the wall into the yard. */
	khan: [
		wall("M7 62L21 32L79 32L93 62Z"),
		roof("M23 58L32 40L68 40L77 58Z"),
		wall(box({ x: 7, top: 60, w: 86, base: 90 })),
		wall(box({ x: 2, top: 54, w: 13, base: 90 })),
		wall(box({ x: 85, top: 54, w: 13, base: 90 })),
		roof(
			`${dome({ cx: 8.5, base: 54, r: 7, h: 9 })}${dome({ cx: 91.5, base: 54, r: 7, h: 9 })}`,
		),
		wall(box({ x: 38, top: 48, w: 24, base: 90 })),
		dark(arch({ cx: 50, base: 90, r: 7, h: 25 })),
		line("M23 72L23 79M30 72L30 79M70 72L70 79M77 72L77 79"),
	],
} satisfies Record<string, Glyph>

export const ROADSIDE_GLYPHS = { glyphs: GLYPHS }
