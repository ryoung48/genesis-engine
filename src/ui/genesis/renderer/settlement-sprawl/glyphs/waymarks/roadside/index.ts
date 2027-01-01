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
		wall("M3 92Q8 74 24 70Q50 67 76 70Q92 74 97 92Z"),
		fine("M74 75L84 89M82 77L91 90M66 74L75 88M14 84L20 79M28 78L35 75"),
	],
	/** A broad hill with a flat top, wide enough for a village; left open, so that the ground shows as it does on the map's own hills. */
	brow: [
		line("M1 92Q13 87 19 74Q23 62 33 61Q50 58 67 61Q77 62 81 74Q87 87 99 92"),
		fine(
			"M66 63L78 70M68 69L81 77M70 75L85 84M72 81L90 90M74 87L84 92M76 66L80 68",
		),
	],
	/** The same hill with its slopes cut into terraces. */
	terracedBrow: [
		line("M1 92Q13 87 19 74Q23 62 33 61Q50 58 67 61Q77 62 81 74Q87 87 99 92"),
		line("M22 69Q50 74 78 69M16 78Q50 85 84 78M8 86Q50 95 92 86"),
		fine(
			"M30 71v4M42 72v4M54 72v4M66 71v4M24 80v4M37 82v4M50 82v4M63 82v4M76 80v4M18 88v3M32 90v3M46 91v3M60 90v3M74 89v3",
		),
	],
	/** Steep rock with a flat top and a path up to it. */
	crag: [
		wall(
			"M2 90L6 74L11 68L11 56L16 49L18 43L34 41L52 42L68 40L83 43L86 52L91 59L91 72L98 90Z",
		),
		roof("M83 43L86 52L91 59L91 72L98 90L85 90L81 74L75 66L76 52Z"),
		line("M44 90Q58 84 51 76Q42 68 51 60Q60 53 53 43"),
		fine(
			"M22 47L23 60M31 46L31 54M17 64L20 76M28 66L29 80M12 80L10 88M37 56L38 68M66 46L66 58M64 66L66 78M70 78L72 88M24 84L24 88",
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
	/** Fish hung up to dry. */
	fishRack: [
		line("M8 90L18 38L28 90M72 90L82 38L92 90M13 44L87 44M15 68L85 68"),
		wall(
			[30, 44, 58, 70]
				.flatMap((x) => [
					`M${x} 44Q${x + 7} 53 ${x} 62Q${x - 7} 53 ${x} 44Z`,
					`M${x - 2} 68Q${x + 5} 77 ${x - 2} 86Q${x - 9} 77 ${x - 2} 68Z`,
				])
				.join(""),
		),
	],
	nets: [
		line("M10 90L10 40M50 90L50 42M90 90L90 40"),
		wall("M10 44Q30 58 50 46Q70 58 90 44L86 76Q68 86 50 77Q32 86 14 76Z"),
		fine(
			"M20 50L34 81M31 53L47 78M42 50L60 80M56 48L74 80M68 52L84 77M32 53L18 78M46 48L30 81M60 50L44 78M72 52L58 79M84 48L72 80",
		),
	],
	beachedBoat: [
		line("M62 58L90 36M30 88L24 96M70 88L76 96"),
		wall("M4 56Q50 78 96 54Q90 84 70 90L30 90Q10 86 4 56Z"),
		roof("M4 56Q50 46 96 54Q50 78 4 56Z"),
		line("M34 53L36 66M62 52L63 66"),
		fine("M14 72Q50 86 86 70"),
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
