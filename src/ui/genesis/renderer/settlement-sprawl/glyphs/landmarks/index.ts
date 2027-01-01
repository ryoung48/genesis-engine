import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { ANDEAN_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/andean"
import { ARCTIC_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/arctic"
import { PUEBLO_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/pueblo"
import { ROCKCUT_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/rockcut"
import { TOWERHOUSE_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/towerhouse"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { LandmarkGlyphs } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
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
const { wall, roof, line, fine } = PARTS

/** The large buildings of each style, standing on the line at 90. Gabled towns have drawings of their own. */
const LANDMARKS: Record<Exclude<SettlementStyle, "gabled">, LandmarkGlyphs> = {
	mediterranean: {
		shrine: [
			wall(box({ x: 70, top: 26, w: 16, base: 90 })),
			roof(cone({ cx: 78, base: 27, r: 12, h: 12 })),
			wall("M14 90L14 54L40 38L66 54L66 90Z"),
			roof("M9 57L40 36L71 57L66 59L40 42L14 59Z"),
			line(
				`${arch({ cx: 40, base: 90, r: 7, h: 20 })}${arch({ cx: 78, base: 46, r: 4, h: 11 })}M40 54a4 4 0 1 1 -0.1 0ZM78 15L78 8`,
			),
		],
		temple: [
			wall(box({ x: 82, top: 24, w: 13, base: 90 })),
			roof(cone({ cx: 88.5, base: 25, r: 10, h: 13 })),
			wall(box({ x: 28, top: 42, w: 36, base: 62 })),
			roof(dome({ cx: 46, base: 44, r: 21, h: 28 })),
			wall(box({ x: 42, top: 8, w: 8, base: 17 })),
			wall(box({ x: 8, top: 62, w: 72, base: 90 })),
			roof(hip({ cx: 44, base: 64, r: 40, h: 9, ridge: 32 })),
			line(
				`${[20, 44, 68].map((cx) => arch({ cx, base: 90, r: 6, h: 17 })).join("")}M46 8L46 2`,
			),
			fine("M34 24L32 42M46 18L46 42M58 24L60 42"),
		],
		palace: [
			wall(battlement({ x: 38, top: 10, w: 24, base: 60, teeth: 3, tooth: 6 })),
			wall(battlement({ x: 8, top: 44, w: 84, base: 90, teeth: 8, tooth: 6 })),
			line(
				`${arch({ cx: 50, base: 90, r: 8, h: 22 })}M20 62L20 70M34 62L34 70M66 62L66 70M80 62L80 70M50 24L50 33M8 56L92 56`,
			),
		],
		tower: [
			wall(box({ x: 37, top: 24, w: 26, base: 90 })),
			roof(cone({ cx: 50, base: 25, r: 18, h: 15 })),
			line(
				`${arch({ cx: 50, base: 44, r: 6, h: 13 })}M37 50L63 50M37 70L63 70M50 56L50 64M50 10L50 4`,
			),
		],
	},
	onion: {
		shrine: [
			wall(box({ x: 42, top: 40, w: 16, base: 64 })),
			roof(onion({ cx: 50, base: 41, r: 16, h: 32 })),
			wall(box({ x: 22, top: 60, w: 56, base: 90 })),
			roof(hip({ cx: 50, base: 62, r: 34, h: 9, ridge: 20 })),
			line(
				`${arch({ cx: 50, base: 90, r: 7, h: 19 })}M50 10L50 2M46 5L54 5M32 72L32 80M68 72L68 80`,
			),
		],
		temple: [
			wall(box({ x: 43, top: 36, w: 14, base: 62 })),
			roof(onion({ cx: 50, base: 37, r: 16, h: 31 })),
			wall(box({ x: 17, top: 48, w: 12, base: 64 })),
			roof(onion({ cx: 23, base: 49, r: 13, h: 27 })),
			wall(box({ x: 71, top: 48, w: 12, base: 64 })),
			roof(onion({ cx: 77, base: 49, r: 13, h: 27 })),
			wall("M10 90L10 64Q23 52 36 64Q50 50 64 64Q77 52 90 64L90 90Z"),
			line(
				`${arch({ cx: 50, base: 90, r: 7, h: 18 })}M50 6L50 1M23 22L23 15M77 22L77 15M36 64L36 90M64 64L64 90M23 70L23 79M77 70L77 79`,
			),
		],
		palace: [
			wall(box({ x: 38, top: 36, w: 24, base: 66 })),
			roof(cone({ cx: 50, base: 38, r: 18, h: 32 })),
			wall(box({ x: 10, top: 62, w: 80, base: 90 })),
			roof(hip({ cx: 27, base: 63, r: 21, h: 20, ridge: 9 })),
			roof(hip({ cx: 73, base: 63, r: 21, h: 20, ridge: 9 })),
			line(
				`${arch({ cx: 50, base: 90, r: 8, h: 20 })}M50 6L50 1M22 72L22 80M33 72L33 80M67 72L67 80M78 72L78 80M50 46L50 55`,
			),
		],
		tower: [
			wall(box({ x: 36, top: 52, w: 28, base: 90 })),
			wall(box({ x: 40, top: 32, w: 20, base: 53 })),
			roof(onion({ cx: 50, base: 33, r: 15, h: 27 })),
			line(
				`${arch({ cx: 50, base: 51, r: 5, h: 12 })}${arch({ cx: 50, base: 90, r: 6, h: 18 })}M50 6L50 1`,
			),
		],
	},
	domed: {
		shrine: [
			wall(box({ x: 77, top: 26, w: 10, base: 90 })),
			roof(onion({ cx: 82, base: 27, r: 9, h: 18 })),
			wall(box({ x: 22, top: 52, w: 40, base: 64 })),
			roof(dome({ cx: 42, base: 53, r: 20, h: 25 })),
			wall(box({ x: 12, top: 62, w: 60, base: 90 })),
			line(
				`${arch({ cx: 42, base: 90, r: 8, h: 20 })}${arch({ cx: 23, base: 86, r: 4, h: 12 })}${arch({ cx: 61, base: 86, r: 4, h: 12 })}M42 28L42 19M75 42L89 42`,
			),
		],
		temple: [
			wall(box({ x: 7, top: 24, w: 9, base: 90 })),
			roof(onion({ cx: 11.5, base: 25, r: 8, h: 18 })),
			wall(box({ x: 84, top: 24, w: 9, base: 90 })),
			roof(onion({ cx: 88.5, base: 25, r: 8, h: 18 })),
			wall(box({ x: 32, top: 44, w: 36, base: 62 })),
			roof(onion({ cx: 50, base: 46, r: 29, h: 40 })),
			wall(box({ x: 19, top: 62, w: 62, base: 90 })),
			wall(box({ x: 37, top: 54, w: 26, base: 90 })),
			line(
				`${arch({ cx: 50, base: 90, r: 9, h: 25 })}${arch({ cx: 28, base: 88, r: 4, h: 14 })}${arch({ cx: 72, base: 88, r: 4, h: 14 })}M5 42L18 42M82 42L95 42M50 6L50 1`,
			),
		],
		palace: [
			wall(box({ x: 34, top: 36, w: 32, base: 60 })),
			roof(dome({ cx: 50, base: 37, r: 18, h: 21 })),
			wall(battlement({ x: 8, top: 54, w: 84, base: 90, teeth: 9, tooth: 5 })),
			wall(box({ x: 36, top: 48, w: 28, base: 90 })),
			line(
				`${arch({ cx: 50, base: 90, r: 9, h: 28 })}${[17, 28, 72, 83].map((cx) => arch({ cx, base: 84, r: 3.5, h: 13 })).join("")}M50 16L50 8`,
			),
		],
		tower: [
			wall(taper({ x: 38, top: 44, w: 24, base: 90, inset: 3 })),
			wall(box({ x: 36, top: 40, w: 28, base: 46 })),
			wall(box({ x: 43, top: 22, w: 14, base: 41 })),
			roof(onion({ cx: 50, base: 23, r: 11, h: 17 })),
			line("M50 29L50 37M50 54L50 62M50 78L50 90M50 6L50 1M39 68L61 68"),
		],
	},
	mudbrick: {
		shrine: [
			wall(taper({ x: 12, top: 62, w: 76, base: 90, inset: 2 })),
			wall("M36 90L41 32L50 18L59 32L64 90Z"),
			line(
				"M34 42L42 42M58 42L66 42M33 54L41 54M59 54L67 54M45 90L45 76L55 76L55 90M50 18L50 11M14 62L18 54L22 62M78 62L82 54L86 62",
			),
		],
		temple: [
			wall(taper({ x: 5, top: 56, w: 90, base: 90, inset: 2 })),
			wall("M10 90L14 36L21 24L28 36L32 90Z"),
			wall("M37 90L43 22L50 8L57 22L63 90Z"),
			wall("M68 90L72 36L79 24L86 36L90 90Z"),
			line(
				`${arch({ cx: 50, base: 90, r: 5, h: 16 })}M9 46L33 46M8 60L34 60M37 34L63 34M35 48L65 48M34 62L66 62M67 46L91 46M66 60L92 60`,
			),
		],
		palace: [
			wall(taper({ x: 26, top: 34, w: 48, base: 70, inset: 5 })),
			wall(taper({ x: 6, top: 58, w: 88, base: 90, inset: 5 })),
			line(
				`${arch({ cx: 50, base: 90, r: 7, h: 20 })}M32 34L32 26L38 34M44 34L50 26L56 34M62 34L68 26L68 34M40 46L46 46M54 46L60 46M20 70L20 77M32 70L32 77M68 70L68 77M80 70L80 77M12 58L16 51L20 58M80 58L84 51L88 58`,
			),
		],
		tower: [
			wall("M32 90L39 26L50 12L61 26L68 90Z"),
			line(
				"M33 36L67 36M31 50L69 50M29 64L71 64M45 90L45 76L55 76L55 90M50 12L50 5",
			),
			fine("M58 30L63 88"),
		],
	},
	thatched: {
		shrine: [
			wall(box({ x: 24, top: 62, w: 52, base: 90 })),
			roof(cone({ cx: 50, base: 67, r: 42, h: 42 })),
			roof(cone({ cx: 50, base: 38, r: 19, h: 28 })),
			line("M44 90L44 74L56 74L56 90M32 72L32 90M68 72L68 90"),
			fine("M36 44L22 64M44 44L38 66M56 44L62 66M64 44L78 64"),
		],
		temple: [
			wall(box({ x: 14, top: 64, w: 72, base: 90 })),
			roof(dome({ cx: 50, base: 69, r: 46, h: 46 })),
			roof(cone({ cx: 50, base: 30, r: 17, h: 24 })),
			line(
				`${arch({ cx: 50, base: 90, r: 7, h: 20 })}M22 74L22 90M34 74L34 90M66 74L66 90M78 74L78 90M8 54L92 54M18 40L82 40`,
			),
			fine("M30 30L20 64M42 28L38 66M58 28L62 66M70 30L80 64"),
		],
		palace: [
			wall(box({ x: 30, top: 42, w: 40, base: 66 })),
			roof(cone({ cx: 50, base: 46, r: 32, h: 40 })),
			wall(box({ x: 8, top: 68, w: 30, base: 90 })),
			roof(cone({ cx: 23, base: 71, r: 23, h: 31 })),
			wall(box({ x: 62, top: 68, w: 30, base: 90 })),
			roof(cone({ cx: 77, base: 71, r: 23, h: 31 })),
			line(
				"M44 90L44 70L56 70L56 90M38 70L62 70M18 90L18 79L28 79L28 90M72 90L72 79L82 79L82 90",
			),
			fine("M46 16L32 42M54 16L68 42"),
		],
		tower: [
			line("M36 54L32 90M64 54L68 90M50 56L50 90M34 72L66 72M36 54L68 90"),
			wall(box({ x: 32, top: 36, w: 36, base: 56 })),
			roof(cone({ cx: 50, base: 40, r: 29, h: 33 })),
			fine("M46 16L36 36M54 16L64 36"),
		],
	},
	pagoda: {
		shrine: [
			wall(box({ x: 22, top: 58, w: 56, base: 84 })),
			roof(eaves({ cx: 50, base: 62, r: 46, h: 20, ridge: 27 })),
			wall(box({ x: 32, top: 34, w: 36, base: 46 })),
			roof(eaves({ cx: 50, base: 38, r: 36, h: 24, ridge: 15 })),
			wall(box({ x: 14, top: 83, w: 72, base: 90 })),
			line("M43 83L43 68L57 68L57 83M32 66L32 83M68 66L68 83"),
		],
		temple: [
			wall(box({ x: 40, top: 20, w: 20, base: 32 })),
			roof(eaves({ cx: 50, base: 23, r: 25, h: 15, ridge: 4 })),
			wall(box({ x: 33, top: 36, w: 34, base: 52 })),
			roof(eaves({ cx: 50, base: 41, r: 34, h: 13, ridge: 15 })),
			wall(box({ x: 24, top: 56, w: 52, base: 82 })),
			roof(eaves({ cx: 50, base: 62, r: 46, h: 15, ridge: 23 })),
			wall(box({ x: 10, top: 82, w: 80, base: 90 })),
			line(
				"M50 8L50 1M43 82L43 68L57 68L57 82M33 66L33 82M67 66L67 82M42 45L42 50M50 45L50 50M58 45L58 50",
			),
		],
		palace: [
			wall(box({ x: 24, top: 38, w: 52, base: 58 })),
			roof(eaves({ cx: 50, base: 42, r: 44, h: 26, ridge: 27 })),
			wall(taper({ x: 6, top: 62, w: 88, base: 90, inset: 5 })),
			roof(box({ x: 9, top: 56, w: 82, base: 64 })),
			line(
				`${arch({ cx: 50, base: 90, r: 7, h: 18 })}${arch({ cx: 27, base: 90, r: 5, h: 14 })}${arch({ cx: 73, base: 90, r: 5, h: 14 })}M34 46L34 56M50 46L50 56M66 46L66 56M22 15L78 15`,
			),
			fine("M36 20L28 36M50 20L50 38M64 20L72 36"),
		],
		tower: [
			...[84, 64, 46, 30].flatMap((base, tier) => {
				const r = 29 - 4 * tier
				return [
					wall(
						box({
							x: 50 - r * 0.56,
							top: base - 12,
							w: r * 1.12,
							base: base + 6,
						}),
					),
					roof(eaves({ cx: 50, base: base - 8, r, h: 11, ridge: r * 0.5 })),
				]
			}),
			line("M50 11L50 2M46 90L46 81L54 81L54 90"),
		],
	},
	indic: {
		shrine: [
			wall(spire({ cx: 64, base: 90, r: 20, h: 78 })),
			wall(box({ x: 12, top: 62, w: 42, base: 90 })),
			roof(hip({ cx: 33, base: 64, r: 26, h: 13, ridge: 12 })),
			line(
				"M46 64L83 64M48 50L81 50M51 38L77 38M56 26L72 26M64 12L64 4M22 64L22 90M33 64L33 90M44 64L44 90",
			),
		],
		temple: [
			wall(spire({ cx: 22, base: 70, r: 14, h: 46 })),
			wall(spire({ cx: 78, base: 70, r: 14, h: 46 })),
			wall(spire({ cx: 50, base: 72, r: 20, h: 66 })),
			wall(box({ x: 8, top: 68, w: 84, base: 90 })),
			roof(box({ x: 5, top: 63, w: 90, base: 71 })),
			line(
				`${arch({ cx: 50, base: 90, r: 6, h: 15 })}M31 54L69 54M33 42L67 42M37 30L63 30M42 20L58 20M10 54L31 54M69 54L90 54M14 42L29 42M71 42L86 42M50 6L50 1M20 71L20 90M32 71L32 90M68 71L68 90M80 71L80 90`,
			),
		],
		palace: [
			wall(box({ x: 20, top: 40, w: 60, base: 66 })),
			...[22, 50, 78].map((cx) =>
				roof(
					dome({
						cx,
						base: cx === 50 ? 34 : 40,
						r: cx === 50 ? 14 : 10,
						h: 16,
					}),
				),
			),
			roof(box({ x: 16, top: 36, w: 68, base: 43 })),
			wall(box({ x: 8, top: 66, w: 84, base: 90 })),
			roof(box({ x: 5, top: 60, w: 90, base: 68 })),
			line(
				`${[18, 34, 50, 66, 82].map((cx) => arch({ cx, base: 90, r: 5, h: 16 })).join("")}${[32, 50, 68].map((cx) => arch({ cx, base: 60, r: 4, h: 12 })).join("")}M50 18L50 10`,
			),
		],
		tower: [
			wall("M30 90L40 24L60 24L70 90Z"),
			roof(hip({ cx: 50, base: 26, r: 16, h: 14, ridge: 9 })),
			line(
				"M33 72L67 72M35 60L65 60M36 49L64 49M38 37L62 37M45 90L45 79L55 79L55 90M42 12L42 6M50 12L50 6M58 12L58 6",
			),
		],
	},
	stilted: {
		shrine: [
			wall(box({ x: 22, top: 62, w: 56, base: 84 })),
			roof(hip({ cx: 50, base: 65, r: 42, h: 15, ridge: 27 })),
			roof(hip({ cx: 50, base: 52, r: 31, h: 15, ridge: 16 })),
			roof(peak({ cx: 50, base: 40, r: 21, h: 33 })),
			wall(box({ x: 14, top: 83, w: 72, base: 90 })),
			line(
				"M43 83L43 70L57 70L57 83M8 65L4 58M92 65L96 58M19 52L15 45M81 52L85 45",
			),
		],
		temple: [
			wall(spire({ cx: 18, base: 76, r: 10, h: 40 })),
			wall(spire({ cx: 82, base: 76, r: 10, h: 40 })),
			wall(spire({ cx: 50, base: 60, r: 15, h: 50 })),
			wall(dome({ cx: 50, base: 66, r: 26, h: 30 })),
			wall(box({ x: 20, top: 64, w: 60, base: 77 })),
			wall(box({ x: 7, top: 76, w: 86, base: 90 })),
			line(
				`${arch({ cx: 50, base: 90, r: 6, h: 18 })}M50 10L50 2M26 56L74 56M40 30L60 30M43 22L57 22M7 83L40 83M60 83L93 83M18 36L18 30M82 36L82 30`,
			),
		],
		palace: [
			line(
				"M14 78L14 90M28 78L28 90M42 78L42 90M58 78L58 90M72 78L72 90M86 78L86 90",
			),
			wall(box({ x: 8, top: 60, w: 84, base: 79 })),
			roof(saddle({ cx: 28, base: 63, r: 22, h: 32, ridge: 25 })),
			roof(saddle({ cx: 72, base: 63, r: 22, h: 32, ridge: 25 })),
			roof(saddle({ cx: 50, base: 62, r: 27, h: 54, ridge: 36 })),
			line("M44 79L44 67L56 67L56 79"),
			fine("M34 26L36 56M50 42L50 60M66 26L64 56"),
		],
		tower: [
			line("M36 60L32 90M64 60L68 90M34 76L66 76"),
			wall(box({ x: 32, top: 46, w: 36, base: 62 })),
			roof(saddle({ cx: 50, base: 50, r: 26, h: 24, ridge: 30 })),
			wall(box({ x: 40, top: 28, w: 20, base: 40 })),
			roof(peak({ cx: 50, base: 31, r: 20, h: 27 })),
		],
	},
	yurt: {
		shrine: [
			line("M14 90L14 32M86 90L86 32M14 34Q50 52 86 34"),
			roof("M26 39L32 41L28 50ZM47 43L53 43L50 53ZM68 41L74 39L72 50Z"),
			wall(box({ x: 26, top: 68, w: 48, base: 90 })),
			roof(dome({ cx: 50, base: 70, r: 29, h: 20 })),
			line("M44 90L44 76L56 76L56 90"),
		],
		temple: [
			wall(box({ x: 30, top: 38, w: 40, base: 52 })),
			roof(eaves({ cx: 50, base: 41, r: 31, h: 22, ridge: 9 })),
			wall(box({ x: 16, top: 62, w: 68, base: 90 })),
			roof(eaves({ cx: 50, base: 66, r: 46, h: 17, ridge: 28 })),
			line(
				"M50 19L50 9M43 90L43 74L57 74L57 90M28 70L28 90M72 70L72 90M40 43L40 49M60 43L60 49",
			),
		],
		palace: [
			line("M12 64L12 10M88 64L88 10"),
			roof("M12 11L27 16L12 23ZM88 11L73 16L88 23Z"),
			wall(box({ x: 12, top: 62, w: 76, base: 90 })),
			roof(dome({ cx: 50, base: 65, r: 44, h: 40 })),
			roof(dome({ cx: 50, base: 27, r: 12, h: 10 })),
			line(
				"M42 90L42 71L58 71L58 90M12 76L34 76M66 76L88 76M10 54Q50 64 90 54",
			),
			fine("M40 28L26 62M60 28L74 62"),
		],
		tower: [
			line("M50 48L50 6"),
			roof("M50 7L68 13L50 20Z"),
			wall(taper({ x: 26, top: 74, w: 48, base: 90, inset: 5 })),
			wall(dome({ cx: 50, base: 75, r: 18, h: 24 })),
			wall(box({ x: 44, top: 34, w: 12, base: 53 })),
			line("M33 66L67 66M24 82L76 82"),
		],
	},
	pyramid: {
		shrine: [
			wall(taper({ x: 12, top: 70, w: 76, base: 90, inset: 7 })),
			wall(taper({ x: 24, top: 52, w: 52, base: 71, inset: 6 })),
			wall(box({ x: 34, top: 36, w: 32, base: 53 })),
			roof(box({ x: 30, top: 24, w: 40, base: 38 })),
			line(
				"M43 53L40 90M57 53L60 90M45 53L45 43L55 43L55 53M41 62L59 62M41 71L59 71M40 80L60 80",
			),
		],
		temple: [
			wall(taper({ x: 3, top: 74, w: 94, base: 90, inset: 6 })),
			wall(taper({ x: 13, top: 58, w: 74, base: 75, inset: 6 })),
			wall(taper({ x: 23, top: 43, w: 54, base: 59, inset: 5 })),
			wall(box({ x: 34, top: 26, w: 32, base: 44 })),
			roof(box({ x: 30, top: 12, w: 40, base: 28 })),
			wall("M42 44L58 44L62 90L38 90Z"),
			line(
				"M45 44L45 33L55 33L55 44M42 53L58 53M41 62L59 62M40 71L60 71M39 80L61 80M36 12L36 6M50 12L50 6M64 12L64 6",
			),
		],
		palace: [
			wall(box({ x: 42, top: 18, w: 18, base: 50 })),
			roof(hip({ cx: 51, base: 20, r: 14, h: 12, ridge: 5 })),
			wall(box({ x: 16, top: 50, w: 68, base: 74 })),
			roof(box({ x: 12, top: 42, w: 76, base: 53 })),
			wall(taper({ x: 4, top: 73, w: 92, base: 90, inset: 5 })),
			line(
				"M26 73L26 60L34 60L34 73M46 73L46 60L54 60L54 73M66 73L66 60L74 60L74 73M40 73L38 90M60 73L62 90M39 82L61 82M42 34L60 34M51 24L51 30",
			),
		],
		tower: [
			wall(taper({ x: 22, top: 72, w: 56, base: 90, inset: 5 })),
			wall(box({ x: 34, top: 36, w: 32, base: 73 })),
			roof(hip({ cx: 50, base: 38, r: 22, h: 22, ridge: 6 })),
			line("M34 55L66 55M45 73L45 61L55 61L55 73M50 42L50 49"),
		],
	},
	lodge: {
		shrine: [
			wall("M12 90Q14 44 50 42Q86 44 88 90Z"),
			line("M50 42L50 32M44 42L56 42M17 68Q50 60 83 68M27 53Q50 47 73 53"),
			roof(box({ x: 40, top: 68, w: 20, base: 90 })),
			line("M30 51L24 90M70 51L76 90"),
		],
		temple: [
			wall(taper({ x: 3, top: 66, w: 94, base: 90, inset: 16 })),
			line("M42 66L36 90M58 66L64 90M40 74L60 74M38 82L62 82"),
			wall(box({ x: 30, top: 48, w: 40, base: 67 })),
			roof(hip({ cx: 50, base: 51, r: 31, h: 32, ridge: 13 })),
			line("M45 66L45 56L55 56L55 66"),
			fine("M42 22L28 47M50 22L50 48M58 22L72 47"),
		],
		palace: [
			line("M30 24L30 34M50 22L50 32M70 24L70 34"),
			roof("M4 90L4 62Q8 32 28 32L72 32Q92 32 96 62L96 90Z"),
			line("M22 33L22 90M78 33L78 90M5 62L95 62M9 46L91 46"),
			wall(arch({ cx: 50, base: 90, r: 15, h: 40 })),
			line("M44 90L44 72L56 72L56 90"),
		],
		tower: [
			wall(box({ x: 42, top: 14, w: 16, base: 90 })),
			roof("M42 28L20 20L26 34L42 38ZM58 28L80 20L74 34L58 38Z"),
			line(
				"M42 42L58 42M42 64L58 64M47 50L47 53M53 50L53 53M46 59L54 59M47 72L47 75M53 72L53 75M46 82L54 82M47 22L47 25M53 22L53 25M46 33L54 33",
			),
		],
	},
	norse: {
		shrine: [
			wall(box({ x: 42, top: 32, w: 16, base: 44 })),
			roof(cone({ cx: 50, base: 34, r: 15, h: 28 })),
			wall(box({ x: 30, top: 54, w: 40, base: 66 })),
			roof(hip({ cx: 50, base: 57, r: 31, h: 17, ridge: 10 })),
			wall(box({ x: 20, top: 74, w: 60, base: 90 })),
			roof(hip({ cx: 50, base: 78, r: 41, h: 16, ridge: 20 })),
			line("M50 6L50 1M44 90L44 80L56 80L56 90M19 57L15 49M81 57L85 49"),
		],
		temple: [
			wall(box({ x: 43, top: 24, w: 14, base: 32 })),
			roof(cone({ cx: 50, base: 26, r: 14, h: 22 })),
			wall(box({ x: 35, top: 40, w: 30, base: 50 })),
			roof(hip({ cx: 50, base: 43, r: 25, h: 14, ridge: 9 })),
			wall(box({ x: 24, top: 58, w: 52, base: 68 })),
			roof(hip({ cx: 50, base: 61, r: 37, h: 15, ridge: 18 })),
			wall(box({ x: 12, top: 76, w: 76, base: 90 })),
			roof(hip({ cx: 50, base: 79, r: 48, h: 15, ridge: 29 })),
			wall(box({ x: 40, top: 72, w: 20, base: 90 })),
			roof(cone({ cx: 50, base: 75, r: 18, h: 20 })),
			line(
				"M25 43L20 35M75 43L80 35M13 61L8 53M87 61L92 53M46 90L46 80L54 80L54 90",
			),
		],
		palace: [
			line("M4 22L18 46M20 22L5 46M80 22L95 46M96 22L82 46"),
			wall(box({ x: 10, top: 68, w: 80, base: 90 })),
			roof(hogback({ cx: 50, base: 74, r: 46, h: 46, ridge: 37 })),
			wall(box({ x: 38, top: 62, w: 24, base: 90 })),
			roof(cone({ cx: 50, base: 66, r: 20, h: 26 })),
			line("M44 90L44 74L56 74L56 90M22 76L22 90M78 76L78 90"),
			fine("M24 40L12 66M34 36L28 64M66 36L72 64M76 40L88 66"),
		],
		tower: [
			wall(taper({ x: 30, top: 44, w: 40, base: 90, inset: 5 })),
			wall(box({ x: 30, top: 34, w: 40, base: 47 })),
			roof(cone({ cx: 50, base: 37, r: 30, h: 30 })),
			line(
				"M44 90L44 75L56 75L56 90M40 47L40 39M50 47L50 39M60 47L60 39M34 62L66 62",
			),
		],
	},
	japanese: {
		shrine: [
			wall(box({ x: 34, top: 62, w: 48, base: 84 })),
			roof(eaves({ cx: 58, base: 64, r: 38, h: 18, ridge: 21 })),
			roof(cone({ cx: 58, base: 50, r: 22, h: 20 })),
			line("M48 69L48 84M68 69L68 84M32 86L86 86"),
			wall(box({ x: 10, top: 48, w: 6, base: 90 })),
			wall(box({ x: 32, top: 48, w: 6, base: 90 })),
			wall(box({ x: 8, top: 55, w: 32, base: 60 })),
			roof("M2 38Q24 46 46 38L44 47Q24 52 4 47Z"),
		],
		temple: [
			wall(box({ x: 20, top: 58, w: 60, base: 84 })),
			roof(eaves({ cx: 50, base: 62, r: 48, h: 18, ridge: 28 })),
			wall(box({ x: 28, top: 36, w: 44, base: 46 })),
			roof(eaves({ cx: 50, base: 39, r: 40, h: 16, ridge: 25 })),
			roof(cone({ cx: 50, base: 27, r: 26, h: 20 })),
			wall(box({ x: 12, top: 83, w: 76, base: 90 })),
			line(
				"M43 83L43 68L57 68L57 83M30 66L30 83M70 66L70 83M40 42L40 46M50 42L50 46M60 42L60 46",
			),
		],
		palace: [
			wall(box({ x: 39, top: 18, w: 22, base: 28 })),
			roof(eaves({ cx: 50, base: 20, r: 22, h: 8, ridge: 13 })),
			roof(cone({ cx: 50, base: 14, r: 13, h: 12 })),
			wall(box({ x: 32, top: 34, w: 36, base: 46 })),
			roof(eaves({ cx: 50, base: 36, r: 31, h: 10, ridge: 18 })),
			wall(box({ x: 23, top: 50, w: 54, base: 66 })),
			roof(eaves({ cx: 50, base: 54, r: 41, h: 11, ridge: 25 })),
			roof(cone({ cx: 50, base: 52, r: 14, h: 14 })),
			wall("M4 90Q16 80 20 65L80 65Q84 80 96 90Z"),
			line(
				"M34 57L34 63M44 57L44 63M56 57L56 63M66 57L66 63M42 39L42 44M58 39L58 44M16 77L84 77M36 66L36 77M62 66L62 77M26 78L26 89M50 78L50 89M74 78L74 89",
			),
		],
		tower: [
			...[82, 66, 50, 34].flatMap((base, tier) => {
				const r = 32 - 3 * tier
				return [
					wall(
						box({
							x: 50 - r * 0.42,
							top: base - 8,
							w: r * 0.84,
							base: base + 8,
						}),
					),
					roof(eaves({ cx: 50, base: base - 4, r, h: 8, ridge: r * 0.45 })),
				]
			}),
			line("M50 22L50 3M46 9L54 9M46 14L54 14"),
		],
	},
	tibetan: {
		shrine: [
			wall(taper({ x: 14, top: 48, w: 72, base: 90, inset: 5 })),
			roof(box({ x: 16, top: 42, w: 68, base: 52 })),
			roof(eaves({ cx: 50, base: 42, r: 25, h: 15, ridge: 11 })),
			line(
				"M50 27L50 19M30 60L30 68M70 60L70 68M44 90L44 70L56 70L56 90M38 70L62 70M24 42L24 32M76 42L76 32",
			),
		],
		temple: [
			wall(taper({ x: 20, top: 34, w: 60, base: 66, inset: 4 })),
			roof(box({ x: 22, top: 28, w: 56, base: 38 })),
			roof(eaves({ cx: 50, base: 28, r: 27, h: 17, ridge: 13 })),
			wall(taper({ x: 5, top: 62, w: 90, base: 90, inset: 4 })),
			roof(box({ x: 7, top: 56, w: 86, base: 66 })),
			line(
				"M50 11L50 3M36 44L36 51M50 44L50 51M64 44L64 51M18 73L18 80M30 73L30 80M70 73L70 80M82 73L82 80M43 90L43 74L57 74L57 90",
			),
		],
		palace: [
			wall(taper({ x: 28, top: 16, w: 44, base: 66, inset: 4 })),
			roof(box({ x: 30, top: 11, w: 40, base: 20 })),
			wall(taper({ x: 3, top: 42, w: 36, base: 90, inset: 5 })),
			roof(box({ x: 7, top: 36, w: 28, base: 46 })),
			wall(taper({ x: 61, top: 42, w: 36, base: 90, inset: 5 })),
			roof(box({ x: 65, top: 36, w: 28, base: 46 })),
			wall(taper({ x: 24, top: 60, w: 52, base: 90, inset: 3 })),
			line(
				"M27 88L50 73L73 88M46 72L46 63L54 63L54 72M40 28L40 34M50 28L50 34M60 28L60 34M40 44L40 50M50 44L50 50M60 44L60 50M16 54L16 60M26 54L26 60M16 70L16 76M74 54L74 60M84 54L84 60M84 70L84 76M50 11L50 3",
			),
		],
		tower: [
			wall(taper({ x: 20, top: 76, w: 60, base: 90, inset: 5 })),
			wall(taper({ x: 27, top: 64, w: 46, base: 77, inset: 4 })),
			wall("M34 65Q24 42 50 40Q76 42 66 65Z"),
			wall(box({ x: 42, top: 31, w: 16, base: 41 })),
			roof(cone({ cx: 50, base: 32, r: 8, h: 24 })),
			line("M50 8L50 2M46 64L46 53L54 53L54 64"),
		],
	},
	polynesian: {
		shrine: [
			wall(box({ x: 10, top: 78, w: 80, base: 90 })),
			wall(box({ x: 28, top: 58, w: 44, base: 79 })),
			roof(peak({ cx: 50, base: 64, r: 35, h: 58 })),
			line("M44 78L44 67L56 67L56 78M10 84L90 84M16 78L16 60M84 78L84 60"),
			fine("M48 20L36 56M52 20L64 56"),
		],
		temple: [
			wall(taper({ x: 4, top: 78, w: 92, base: 90, inset: 4 })),
			wall(taper({ x: 14, top: 66, w: 72, base: 79, inset: 4 })),
			wall(taper({ x: 24, top: 54, w: 52, base: 67, inset: 4 })),
			wall(box({ x: 36, top: 40, w: 28, base: 55 })),
			roof(peak({ cx: 50, base: 44, r: 24, h: 40 })),
			line(
				"M45 54L45 46L55 46L55 54M8 78L8 50M92 78L92 50M4 54L12 54M88 54L96 54",
			),
		],
		palace: [
			line("M42 4L50 16L58 4"),
			wall(box({ x: 16, top: 64, w: 68, base: 90 })),
			roof(peak({ cx: 50, base: 74, r: 48, h: 62 })),
			wall(peak({ cx: 50, base: 74, r: 31, h: 43 })),
			line(
				"M50 32L50 58M39 58L61 58M44 90L44 64L56 64L56 90M28 74L28 90M72 74L72 90",
			),
		],
		tower: [
			wall(box({ x: 43, top: 20, w: 14, base: 90 })),
			line(
				"M43 38L57 38M43 62L57 62M47 27L47 30M53 27L53 30M46 34L54 34M47 48L47 51M53 48L53 51M46 57L54 57M47 72L47 75M53 72L53 75M46 82L54 82",
			),
			roof("M39 20L42 8L58 8L61 20Z"),
			wall(taper({ x: 24, top: 82, w: 52, base: 90, inset: 4 })),
		],
	},
	pueblo: PUEBLO_GLYPHS.landmarks,
	rockcut: ROCKCUT_GLYPHS.landmarks,
	towerhouse: TOWERHOUSE_GLYPHS.landmarks,
	andean: ANDEAN_GLYPHS.landmarks,
	arctic: ARCTIC_GLYPHS.landmarks,
}

export const LANDMARK_GLYPHS = { landmarks: LANDMARKS }
