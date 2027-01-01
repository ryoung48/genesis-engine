import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { ANDEAN_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/andean"
import { ARCTIC_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/arctic"
import { PUEBLO_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/pueblo"
import { ROCKCUT_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/rockcut"
import { TOWERHOUSE_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/towerhouse"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { HomeGlyphs } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const { arch, box, cone, dome, eaves, hip, hogback, peak, saddle, taper } =
	SHAPES
const { wall, roof, line, fine } = PARTS

/** Ordinary houses, standing on the line at 90. Gabled towns have drawings of their own. */
const HOMES: Record<Exclude<SettlementStyle, "gabled">, HomeGlyphs> = {
	mediterranean: {
		small: [
			wall(box({ x: 18, top: 60, w: 64, base: 90 })),
			roof(hip({ cx: 50, base: 62, r: 39, h: 15, ridge: 25 })),
			line("M30 90L30 76L40 76L40 90M52 72L60 72M68 72L74 72"),
			fine("M34 49L28 59M46 49L43 59M58 49L59 59M69 50L74 59"),
		],
		long: [
			wall(box({ x: 8, top: 64, w: 84, base: 90 })),
			roof(hip({ cx: 50, base: 66, r: 47, h: 14, ridge: 35 })),
			line(
				"M18 90L18 80Q23 73 28 80L28 90M38 90L38 80Q43 73 48 80L48 90M58 90L58 80Q63 73 68 80L68 90M76 76L84 76",
			),
			fine("M22 54L16 63M38 54L34 63M54 54L54 63M70 54L74 63"),
		],
		tall: [
			wall(box({ x: 30, top: 38, w: 40, base: 90 })),
			roof(hip({ cx: 50, base: 40, r: 27, h: 13, ridge: 13 })),
			line(
				"M44 90L44 76L55 76L55 90M39 50L45 50M55 50L61 50M39 63L45 63M55 63L61 63",
			),
			fine("M42 29L36 38M52 29L52 38M60 30L64 38"),
		],
		row: [
			wall(box({ x: 54, top: 52, w: 38, base: 90 })),
			roof(hip({ cx: 73, base: 54, r: 24, h: 12, ridge: 13 })),
			wall(box({ x: 8, top: 62, w: 48, base: 90 })),
			roof(hip({ cx: 32, base: 64, r: 29, h: 13, ridge: 17 })),
			line(
				"M18 90L18 77L27 77L27 90M38 75L46 75M68 90L68 76L77 76L77 90M66 64L72 64M79 64L85 64",
			),
		],
	},
	onion: {
		small: [
			wall(box({ x: 24, top: 60, w: 52, base: 90 })),
			roof(cone({ cx: 50, base: 62, r: 35, h: 38 })),
			line("M43 90L43 76L56 76L56 90M46 50L54 50M50 24L50 17"),
			fine("M24 70L38 70M24 80L38 80M62 70L76 70M62 80L76 80"),
		],
		long: [
			wall(box({ x: 10, top: 62, w: 80, base: 90 })),
			roof(hip({ cx: 50, base: 64, r: 47, h: 30, ridge: 27 })),
			line("M26 90L26 76L37 76L37 90M50 74L58 74M70 74L78 74"),
			fine("M30 39L18 60M44 37L37 61M58 37L60 61M70 39L79 60"),
		],
		tall: [
			wall(box({ x: 32, top: 46, w: 36, base: 90 })),
			roof(cone({ cx: 50, base: 48, r: 26, h: 40 })),
			line("M45 90L45 76L56 76L56 90M45 58L55 58M50 8L50 2"),
			fine("M32 68L44 68M58 68L68 68M58 78L68 78"),
		],
		row: [
			wall(box({ x: 54, top: 58, w: 34, base: 90 })),
			roof(cone({ cx: 71, base: 60, r: 24, h: 32 })),
			wall(box({ x: 12, top: 64, w: 38, base: 90 })),
			roof(cone({ cx: 31, base: 66, r: 26, h: 32 })),
			line("M26 90L26 77L36 77L36 90M66 90L66 76L76 76L76 90"),
		],
	},
	domed: {
		small: [
			roof(dome({ cx: 50, base: 60, r: 20, h: 22 })),
			wall(box({ x: 18, top: 58, w: 64, base: 90 })),
			line(
				`${arch({ cx: 36, base: 90, r: 6, h: 18 })}M56 72L62 72M70 72L76 72M50 38L50 31`,
			),
		],
		long: [
			wall(box({ x: 8, top: 58, w: 84, base: 90 })),
			line(
				`M8 66L92 66${arch({ cx: 25, base: 90, r: 6, h: 16 })}M44 76L50 76M62 76L68 76M80 76L84 76`,
			),
			fine("M84 70L84 88"),
		],
		tall: [
			wall(box({ x: 28, top: 38, w: 44, base: 90 })),
			line(
				`M28 46L72 46${arch({ cx: 50, base: 90, r: 7, h: 20 })}M38 56L43 56M57 56L62 56`,
			),
			fine("M66 50L66 86"),
		],
		row: [
			wall(box({ x: 46, top: 46, w: 44, base: 90 })),
			roof(dome({ cx: 28, base: 62, r: 16, h: 16 })),
			wall(box({ x: 8, top: 62, w: 42, base: 90 })),
			line(
				`M50 54L90 54M58 64L64 64M76 64L82 64${arch({ cx: 27, base: 90, r: 6, h: 16 })}${arch({ cx: 70, base: 90, r: 6, h: 17 })}`,
			),
		],
	},
	mudbrick: {
		small: [
			wall(taper({ x: 16, top: 54, w: 68, base: 90, inset: 6 })),
			line(
				"M30 54L30 47M44 54L44 47M58 54L58 47M72 54L72 47M42 90L42 74L54 74L54 90",
			),
			fine("M70 62L72 86"),
		],
		long: [
			wall(taper({ x: 6, top: 60, w: 88, base: 90, inset: 5 })),
			line(
				"M20 60L20 54M35 60L35 54M50 60L50 54M65 60L65 54M80 60L80 54M26 90L26 76L37 76L37 90M54 76L60 76M72 76L78 76",
			),
		],
		tall: [
			wall(taper({ x: 28, top: 30, w: 44, base: 90, inset: 7 })),
			line("M28 44L72 44M26 60L74 60M45 90L45 76L55 76L55 90M46 52L54 52"),
			fine("M62 34L66 86"),
		],
		row: [
			wall(box({ x: 62, top: 62, w: 26, base: 90 })),
			roof(cone({ cx: 75, base: 64, r: 19, h: 26 })),
			wall(taper({ x: 8, top: 50, w: 50, base: 90, inset: 5 })),
			line(
				"M22 50L22 44M34 50L34 44M46 50L46 44M28 90L28 74L39 74L39 90M70 74L79 74",
			),
		],
	},
	thatched: {
		small: [
			wall(box({ x: 30, top: 62, w: 40, base: 90 })),
			roof(cone({ cx: 50, base: 67, r: 34, h: 46 })),
			line("M44 90L44 76L56 76L56 90"),
			fine("M46 32L32 62M50 32L46 64M53 32L60 64M56 38L72 64"),
		],
		long: [
			wall(box({ x: 14, top: 66, w: 72, base: 90 })),
			roof(hip({ cx: 50, base: 70, r: 47, h: 34, ridge: 24 })),
			line("M44 90L44 78L56 78L56 90"),
			fine("M28 40L14 66M38 38L30 68M50 38L48 68M62 38L68 68M72 40L84 66"),
		],
		tall: [
			line("M36 74L34 90M50 74L50 90M64 74L66 90"),
			wall(box({ x: 32, top: 50, w: 36, base: 76 })),
			roof(cone({ cx: 50, base: 54, r: 29, h: 40 })),
			fine("M47 22L36 50M50 22L50 51M54 24L64 50"),
		],
		row: [
			wall(box({ x: 58, top: 60, w: 28, base: 84 })),
			roof(cone({ cx: 72, base: 63, r: 24, h: 36 })),
			wall(box({ x: 14, top: 68, w: 32, base: 90 })),
			roof(cone({ cx: 30, base: 71, r: 27, h: 38 })),
			line("M25 90L25 79L35 79L35 90"),
			fine("M28 40L16 66M32 40L42 66M70 34L60 58M74 34L84 58"),
		],
	},
	pagoda: {
		small: [
			wall(box({ x: 24, top: 64, w: 52, base: 90 })),
			roof(eaves({ cx: 50, base: 66, r: 43, h: 28, ridge: 20 })),
			line("M43 90L43 76L57 76L57 90M30 38L70 38"),
			fine("M40 42L32 59M50 42L50 62M60 42L68 59"),
		],
		long: [
			wall(box({ x: 14, top: 66, w: 72, base: 90 })),
			roof(eaves({ cx: 50, base: 68, r: 48, h: 25, ridge: 31 })),
			line("M30 72L30 90M44 72L44 90M57 72L57 90M71 72L71 90M18 43L82 43"),
			fine("M32 47L24 61M44 47L41 64M56 47L59 64M68 47L76 61"),
		],
		tall: [
			wall(box({ x: 28, top: 60, w: 44, base: 90 })),
			roof(eaves({ cx: 50, base: 64, r: 35, h: 15, ridge: 21 })),
			wall(box({ x: 34, top: 36, w: 32, base: 50 })),
			roof(eaves({ cx: 50, base: 38, r: 33, h: 24, ridge: 13 })),
			line("M44 90L44 76L56 76L56 90"),
			fine("M44 18L38 31M56 18L62 31"),
		],
		row: [
			wall(box({ x: 48, top: 54, w: 38, base: 76 })),
			roof(eaves({ cx: 66, base: 56, r: 31, h: 24, ridge: 14 })),
			wall(box({ x: 14, top: 70, w: 44, base: 90 })),
			roof(eaves({ cx: 36, base: 72, r: 34, h: 24, ridge: 16 })),
			line("M31 90L31 79L41 79L41 90"),
			fine("M30 52L24 66M42 52L48 66M62 36L56 50M72 36L78 50"),
		],
	},
	indic: {
		small: [
			wall(box({ x: 18, top: 58, w: 64, base: 90 })),
			roof(box({ x: 13, top: 52, w: 74, base: 60 })),
			wall(box({ x: 40, top: 42, w: 20, base: 52 })),
			roof(dome({ cx: 50, base: 43, r: 14, h: 13 })),
			line(
				`${arch({ cx: 50, base: 90, r: 7, h: 19 })}M28 72L34 72M66 72L72 72`,
			),
		],
		long: [
			wall(box({ x: 10, top: 62, w: 80, base: 90 })),
			roof(hip({ cx: 50, base: 64, r: 46, h: 13, ridge: 36 })),
			line("M22 66L22 90M36 66L36 90M50 66L50 90M64 66L64 90M78 66L78 90"),
		],
		tall: [
			wall(box({ x: 30, top: 42, w: 40, base: 90 })),
			roof(box({ x: 25, top: 36, w: 50, base: 44 })),
			roof(dome({ cx: 50, base: 36, r: 15, h: 16 })),
			line(
				`M50 20L50 13M30 64L70 64${arch({ cx: 50, base: 90, r: 6, h: 16 })}M40 53L45 53M55 53L60 53`,
			),
		],
		row: [
			wall(box({ x: 52, top: 48, w: 36, base: 90 })),
			roof(box({ x: 48, top: 42, w: 44, base: 50 })),
			wall(box({ x: 10, top: 64, w: 46, base: 90 })),
			roof(hip({ cx: 33, base: 66, r: 28, h: 15, ridge: 15 })),
			line(
				"M26 90L26 77L36 77L36 90M62 60L68 60M74 60L80 60M62 74L68 74M74 74L80 74",
			),
		],
	},
	stilted: {
		small: [
			line("M30 76L30 90M50 76L50 90M70 76L70 90"),
			wall(box({ x: 24, top: 58, w: 52, base: 78 })),
			roof(saddle({ cx: 50, base: 62, r: 32, h: 40, ridge: 44 })),
			fine("M28 38L32 58M42 46L42 60M58 46L58 60M72 38L68 58"),
		],
		long: [
			line("M18 78L18 90M34 78L34 90M50 78L50 90M66 78L66 90M82 78L82 90"),
			wall(box({ x: 12, top: 62, w: 76, base: 80 })),
			roof(hip({ cx: 50, base: 65, r: 46, h: 30, ridge: 25 })),
			fine("M32 39L20 61M44 38L39 62M56 38L61 62M68 39L80 61"),
		],
		tall: [
			line("M34 72L34 90M66 72L66 90M34 82L66 82"),
			wall(box({ x: 30, top: 50, w: 40, base: 74 })),
			roof(saddle({ cx: 50, base: 54, r: 27, h: 46, ridge: 36 })),
			line("M46 74L46 62L54 62L54 74"),
			fine("M34 28L36 50M50 38L50 52M66 28L64 50"),
		],
		row: [
			line("M60 70L60 82M84 70L84 82M16 78L16 90M44 78L44 90"),
			wall(box({ x: 56, top: 54, w: 32, base: 72 })),
			roof(saddle({ cx: 72, base: 57, r: 20, h: 30, ridge: 27 })),
			wall(box({ x: 12, top: 62, w: 36, base: 80 })),
			roof(saddle({ cx: 30, base: 66, r: 23, h: 32, ridge: 30 })),
		],
	},
	yurt: {
		small: [
			wall(box({ x: 20, top: 66, w: 60, base: 90 })),
			roof(dome({ cx: 50, base: 68, r: 34, h: 25 })),
			roof(dome({ cx: 50, base: 46, r: 9, h: 6 })),
			line("M43 90L43 74L57 74L57 90M20 78L36 78M64 78L80 78"),
		],
		long: [
			wall(box({ x: 54, top: 62, w: 36, base: 82 })),
			roof(dome({ cx: 72, base: 64, r: 22, h: 18 })),
			wall(box({ x: 8, top: 70, w: 46, base: 90 })),
			roof(dome({ cx: 31, base: 72, r: 27, h: 21 })),
			line("M25 90L25 78L36 78L36 90M31 51L31 45"),
		],
		tall: [
			line("M78 90L78 30L94 36L78 42"),
			wall(box({ x: 14, top: 62, w: 56, base: 90 })),
			roof(cone({ cx: 42, base: 64, r: 33, h: 27 })),
			line("M36 90L36 74L48 74L48 90M42 37L42 31M14 76L28 76M56 76L70 76"),
		],
		row: [
			wall(box({ x: 36, top: 54, w: 32, base: 72 })),
			roof(dome({ cx: 52, base: 56, r: 20, h: 17 })),
			wall(box({ x: 8, top: 72, w: 34, base: 90 })),
			roof(dome({ cx: 25, base: 74, r: 20, h: 17 })),
			wall(box({ x: 58, top: 72, w: 34, base: 90 })),
			roof(dome({ cx: 75, base: 74, r: 20, h: 17 })),
			line("M21 90L21 79L29 79L29 90M71 90L71 79L79 79L79 90"),
		],
	},
	pyramid: {
		small: [
			wall(taper({ x: 12, top: 78, w: 76, base: 90, inset: 4 })),
			wall(box({ x: 26, top: 58, w: 48, base: 79 })),
			roof(hip({ cx: 50, base: 61, r: 32, h: 26, ridge: 14 })),
			line("M44 78L44 67L56 67L56 78"),
			fine("M42 38L30 57M50 38L50 58M58 38L70 57"),
		],
		long: [
			wall(box({ x: 8, top: 64, w: 84, base: 90 })),
			roof(box({ x: 5, top: 55, w: 90, base: 66 })),
			line(
				"M22 90L22 75L32 75L32 90M45 90L45 75L55 75L55 90M68 90L68 75L78 75L78 90",
			),
			fine("M14 60L86 60"),
		],
		tall: [
			wall(taper({ x: 14, top: 74, w: 72, base: 90, inset: 5 })),
			wall(taper({ x: 23, top: 58, w: 54, base: 75, inset: 4 })),
			wall(box({ x: 34, top: 40, w: 32, base: 59 })),
			roof(box({ x: 30, top: 30, w: 40, base: 42 })),
			line("M44 58L42 90M56 58L58 90M45 58L45 48L55 48L55 58"),
		],
		row: [
			wall(box({ x: 56, top: 58, w: 32, base: 82 })),
			roof(hip({ cx: 72, base: 61, r: 23, h: 24, ridge: 8 })),
			wall(box({ x: 10, top: 66, w: 42, base: 90 })),
			roof(hip({ cx: 31, base: 69, r: 28, h: 26, ridge: 11 })),
			line("M26 90L26 78L36 78L36 90"),
			fine("M26 46L14 65M36 46L48 65M70 40L60 58M76 40L84 58"),
		],
	},
	lodge: {
		small: [
			line("M43 16L55 34M57 16L45 34"),
			wall(cone({ cx: 50, base: 90, r: 31, h: 64 })),
			line("M42 90L50 66L58 90M34 60L66 60"),
		],
		long: [
			roof("M8 90L8 66Q12 44 30 44L70 44Q88 44 92 66L92 90Z"),
			line("M26 45L26 90M74 45L74 90M9 66L91 66"),
			wall(arch({ cx: 50, base: 90, r: 10, h: 26 })),
		],
		tall: [
			line("M42 6L54 26M58 6L46 26"),
			wall(cone({ cx: 50, base: 90, r: 27, h: 74 })),
			line("M43 90L50 68L57 90M39 46L61 46M33 62L67 62"),
		],
		row: [
			line("M64 24L74 40M76 24L66 40M22 34L33 50M34 34L23 50"),
			wall(cone({ cx: 70, base: 82, r: 23, h: 48 })),
			wall(cone({ cx: 28, base: 90, r: 24, h: 48 })),
			line("M22 90L28 72L34 90M64 82L70 65L76 82"),
		],
	},
	norse: {
		small: [
			line("M28 30L38 48M38 30L27 46M62 30L73 46M72 30L62 48"),
			wall(box({ x: 22, top: 70, w: 56, base: 90 })),
			roof(hogback({ cx: 50, base: 75, r: 39, h: 36, ridge: 25 })),
			line("M43 90L43 78L57 78L57 90"),
			fine("M36 46L24 69M50 40L50 68M64 46L76 69"),
		],
		long: [
			line("M8 40L18 56M19 40L7 54M81 40L93 54M92 40L82 56"),
			wall(box({ x: 12, top: 74, w: 76, base: 90 })),
			roof(hogback({ cx: 50, base: 78, r: 48, h: 32, ridge: 36 })),
			line("M30 90L30 79L41 79L41 90"),
			fine("M26 54L16 72M42 50L38 72M58 50L62 72M74 54L84 72"),
		],
		tall: [
			line("M44 10L56 28M56 10L44 28"),
			wall(box({ x: 30, top: 54, w: 40, base: 90 })),
			roof(cone({ cx: 50, base: 58, r: 30, h: 40 })),
			line("M44 90L44 75L56 75L56 90M46 50L54 50"),
			fine("M36 68L36 88M64 68L64 88"),
		],
		row: [
			wall(box({ x: 58, top: 62, w: 28, base: 84 })),
			roof(cone({ cx: 72, base: 65, r: 23, h: 32 })),
			wall(box({ x: 12, top: 74, w: 48, base: 90 })),
			roof(hogback({ cx: 36, base: 77, r: 33, h: 34, ridge: 23 })),
			line("M30 90L30 80L41 80L41 90"),
			fine("M26 50L16 71M46 50L56 71"),
		],
	},
	japanese: {
		small: [
			wall(box({ x: 22, top: 66, w: 56, base: 90 })),
			roof(eaves({ cx: 50, base: 68, r: 43, h: 18, ridge: 24 })),
			roof(cone({ cx: 50, base: 54, r: 25, h: 23 })),
			line("M36 74L36 90M50 74L50 90M64 74L64 90M36 80L64 80"),
			fine("M50 38L50 50"),
		],
		long: [
			wall(box({ x: 12, top: 66, w: 76, base: 90 })),
			roof(eaves({ cx: 50, base: 68, r: 48, h: 22, ridge: 33 })),
			line("M26 72L26 90M42 72L42 90M58 72L58 90M74 72L74 90M26 80L74 80"),
			fine("M30 50L22 62M42 50L39 64M54 50L55 64M68 50L75 62"),
		],
		tall: [
			wall(box({ x: 26, top: 64, w: 48, base: 90 })),
			roof(eaves({ cx: 50, base: 66, r: 37, h: 13, ridge: 23 })),
			wall(box({ x: 32, top: 42, w: 36, base: 54 })),
			roof(eaves({ cx: 50, base: 44, r: 33, h: 14, ridge: 19 })),
			roof(cone({ cx: 50, base: 32, r: 19, h: 17 })),
			line("M42 72L42 90M58 72L58 90M42 80L58 80"),
		],
		row: [
			wall(box({ x: 50, top: 56, w: 40, base: 90 })),
			roof(eaves({ cx: 70, base: 58, r: 27, h: 18, ridge: 15 })),
			wall(box({ x: 10, top: 68, w: 42, base: 90 })),
			roof(eaves({ cx: 31, base: 70, r: 29, h: 18, ridge: 17 })),
			line("M24 76L24 90M38 76L38 90M62 66L62 90M78 66L78 90M62 76L78 76"),
		],
	},
	tibetan: {
		small: [
			wall(taper({ x: 16, top: 52, w: 68, base: 90, inset: 6 })),
			roof(box({ x: 18, top: 46, w: 64, base: 56 })),
			line("M33 64L40 64M60 64L67 64M44 90L44 74L56 74L56 90"),
		],
		long: [
			wall(taper({ x: 6, top: 58, w: 88, base: 90, inset: 5 })),
			roof(box({ x: 8, top: 52, w: 84, base: 62 })),
			line(
				"M20 72L27 72M36 72L43 72M58 72L65 72M74 72L81 72M46 90L46 78L55 78L55 90",
			),
		],
		tall: [
			line("M50 28L50 12L64 17L50 22"),
			wall(taper({ x: 24, top: 34, w: 52, base: 90, inset: 7 })),
			roof(box({ x: 27, top: 28, w: 46, base: 38 })),
			line(
				"M39 48L45 48M56 48L62 48M38 62L44 62M57 62L63 62M45 90L45 76L55 76L55 90",
			),
		],
		row: [
			wall(taper({ x: 40, top: 42, w: 50, base: 90, inset: 5 })),
			roof(box({ x: 42, top: 36, w: 46, base: 46 })),
			wall(taper({ x: 8, top: 62, w: 48, base: 90, inset: 4 })),
			roof(box({ x: 9, top: 56, w: 44, base: 65 })),
			line(
				"M20 74L26 74M34 90L34 77L43 77L43 90M58 56L64 56M72 56L78 56M66 72L72 72",
			),
		],
	},
	polynesian: {
		small: [
			wall(box({ x: 26, top: 66, w: 48, base: 84 })),
			roof(peak({ cx: 50, base: 72, r: 38, h: 58 })),
			line("M44 84L44 74L56 74L56 84M12 88L88 88"),
			fine("M48 30L36 64M50 26L50 66M53 30L64 64"),
		],
		long: [
			line("M18 70L18 88M34 70L34 88M66 70L66 88M82 70L82 88M8 89L92 89"),
			roof("M4 72Q12 38 34 34L66 34Q88 38 96 72Z"),
			fine("M30 37L16 68M42 36L36 69M56 36L62 69M70 37L84 68"),
		],
		tall: [
			wall(box({ x: 32, top: 64, w: 36, base: 84 })),
			roof(peak({ cx: 50, base: 70, r: 30, h: 66 })),
			line("M45 84L45 73L55 73L55 84M18 88L82 88M41 42L59 42"),
			fine("M48 22L38 62M52 22L62 62"),
		],
		row: [
			wall(box({ x: 58, top: 62, w: 28, base: 78 })),
			roof(peak({ cx: 72, base: 66, r: 23, h: 44 })),
			wall(box({ x: 14, top: 72, w: 30, base: 88 })),
			roof(peak({ cx: 29, base: 76, r: 25, h: 46 })),
			line("M24 88L24 79L34 79L34 88"),
			fine("M28 42L20 70M30 42L38 70M71 34L64 60M73 34L80 60"),
		],
	},
	pueblo: PUEBLO_GLYPHS.homes,
	rockcut: ROCKCUT_GLYPHS.homes,
	towerhouse: TOWERHOUSE_GLYPHS.homes,
	andean: ANDEAN_GLYPHS.homes,
	arctic: ARCTIC_GLYPHS.homes,
}

export const HOME_GLYPHS = { homes: HOMES }
