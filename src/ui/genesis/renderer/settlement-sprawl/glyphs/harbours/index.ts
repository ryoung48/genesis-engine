import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { ANDEAN_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/andean"
import { ARCTIC_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/arctic"
import { PUEBLO_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/pueblo"
import { ROCKCUT_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/rockcut"
import { TOWERHOUSE_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/towerhouse"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type {
	Glyph,
	HarbourGlyphs,
} from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const { box, cone, dome, eaves, taper } = SHAPES
const { wall, roof, line, fine } = PARTS

const FLAME = "M50 4Q62 17 56 25L44 25Q38 17 50 4Z"

/** A basket of fire on tall posts. */
const FIRE_POSTS: Glyph = [
	line("M40 38L30 92M60 38L70 92M35 62L65 62M38 48L67 80M62 48L33 80"),
	wall("M34 26L66 26L60 40L40 40Z"),
	roof(FLAME),
]
const MUD_LIGHT: Glyph = [
	wall(taper({ x: 28, top: 32, w: 44, base: 92, inset: 9 })),
	line(
		"M30 50L24 50M70 50L76 50M28 68L22 68M72 68L78 68M44 92L44 76L56 76L56 92",
	),
	roof("M50 8Q62 21 57 32L43 32Q38 21 50 8Z"),
]
const DUGOUT: Glyph = [
	wall("M6 74Q50 84 94 74Q84 92 62 92L38 92Q16 92 6 74Z"),
	line("M34 60L24 92M66 60L76 92"),
]

/** Ships, small boats and harbour lights of each style, afloat or standing on the line at 92. */
const HARBOURS: Record<SettlementStyle, HarbourGlyphs> = {
	// A cog, with castles fore and aft.
	gabled: {
		ship: [
			line("M50 6L50 72"),
			roof("M26 18L74 18Q80 38 73 56Q50 48 27 56Q20 38 26 18Z"),
			wall("M10 62L28 62L28 72L72 72L72 60L92 60L82 92L22 92Z"),
			line("M50 6L64 9L50 13M17 76L84 76M34 84L72 84"),
			fine("M38 20Q34 36 38 52M62 20Q66 36 62 52"),
		],
		skiff: [
			line("M46 24L46 78"),
			roof("M49 28Q76 46 74 70L49 70Z"),
			wall("M18 76L82 76L72 92L28 92Z"),
		],
		beacon: [
			wall("M34 92L40 34L60 34L66 92ZM24 92L24 82L76 82L76 92Z"),
			roof("M38 20L50 8L62 20ZM40 34L40 20L60 20L60 34Z"),
			line(
				"M34 34L66 34M49 46L49 54M49 62L49 70M68 18L84 12M70 26L88 26M32 18L16 12M30 26L12 26",
			),
		],
	},
	// A galley, with a slanting sail and a bank of oars.
	mediterranean: {
		ship: [
			line("M48 18L48 74"),
			roof("M16 52L72 4Q74 40 62 62Q40 50 16 52Z"),
			wall("M2 72L16 76L78 76Q88 74 92 58L97 62Q96 88 80 90L24 90Q12 86 2 72Z"),
			line("M30 82L22 97M40 82L32 97M50 82L42 97M60 82L52 97M70 82L62 97"),
			fine("M66 14Q66 38 56 56M52 26Q50 40 42 50"),
		],
		skiff: [
			line("M44 34L44 78"),
			roof("M18 62L64 20Q66 48 56 68Q36 60 18 62Z"),
			wall("M14 76L86 74L74 92L28 92Z"),
		],
		beacon: [
			wall(box({ x: 28, top: 62, w: 44, base: 92 })),
			wall(box({ x: 35, top: 38, w: 30, base: 63 })),
			wall(box({ x: 42, top: 24, w: 16, base: 39 })),
			roof(FLAME),
			line("M44 92L44 78L56 78L56 92M50 46L50 54"),
		],
	},
	// A river ship, with high ends and one broad sail.
	onion: {
		ship: [
			line("M50 8L50 76"),
			roof("M24 20L76 20L80 58L20 58Z"),
			wall(
				"M6 56Q12 72 24 74L76 74Q88 72 94 56L96 66Q90 92 70 92L30 92Q10 92 4 66Z",
			),
			line("M50 8L62 11L50 15M16 82L84 82"),
			fine("M36 22L34 56M50 22L50 56M64 22L66 56"),
		],
		skiff: [
			wall(
				"M10 64Q18 76 28 76L72 76Q82 76 90 64Q88 92 68 92L32 92Q12 92 10 64Z",
			),
			line("M40 62L28 94M60 62L72 94"),
		],
		beacon: [
			wall(box({ x: 34, top: 44, w: 32, base: 92 })),
			wall(box({ x: 38, top: 28, w: 24, base: 45 })),
			roof(cone({ cx: 50, base: 30, r: 20, h: 24 })),
			line("M34 60L66 60M34 76L66 76M46 44L46 34L54 34L54 44"),
		],
	},
	// A dhow, with two leaning sails.
	domed: {
		ship: [
			line("M36 22L42 74M68 36L70 74"),
			roof("M8 58L54 4Q62 40 48 66Q28 54 8 58Z"),
			roof("M56 62L84 24Q90 48 80 68Q70 60 56 62Z"),
			wall("M2 64L18 76L80 74L92 60L96 62L88 90L28 92Z"),
			line("M20 83L88 82"),
			fine("M48 16Q50 42 40 58"),
		],
		skiff: [
			line("M44 30L48 78"),
			roof("M16 64L64 14Q70 46 58 70Q38 60 16 64Z"),
			wall("M10 70L24 77L86 73L74 92L32 92Z"),
		],
		beacon: [
			wall(taper({ x: 34, top: 42, w: 32, base: 92, inset: 4 })),
			wall(box({ x: 33, top: 37, w: 34, base: 44 })),
			wall(box({ x: 42, top: 22, w: 16, base: 38 })),
			roof(dome({ cx: 50, base: 23, r: 11, h: 13 })),
			line(
				"M50 10L50 3M68 22L82 16M70 30L86 30M32 22L18 16M30 30L14 30M50 54L50 62M50 74L50 92",
			),
		],
	},
	// A long river boat, with a mat roof on hoops.
	mudbrick: {
		ship: [
			wall("M22 74L22 62Q50 44 78 62L78 74Z"),
			roof("M18 62Q50 36 82 62L78 64Q50 46 22 64Z"),
			wall("M2 60Q20 76 50 76Q80 76 98 60Q90 92 66 92L34 92Q10 92 2 60Z"),
			line("M36 56L36 74M50 53L50 74M64 56L64 74M14 76L86 76"),
			fine("M22 82L30 88M36 82L44 88M50 82L58 88M64 82L72 88"),
		],
		skiff: DUGOUT,
		beacon: MUD_LIGHT,
	},
	// A large dugout, with a mat sail.
	thatched: {
		ship: [
			line("M46 16L46 78"),
			roof("M46 18L78 24L74 62L46 62Z"),
			wall("M2 68Q50 84 98 68Q90 92 64 92L36 92Q10 92 2 68Z"),
			line("M22 64L12 95M32 66L24 96"),
			fine("M56 20L55 62M66 22L64 62M46 34L77 37M46 48L76 50"),
		],
		skiff: DUGOUT,
		beacon: FIRE_POSTS,
	},
	// A junk, with battened sails.
	pagoda: {
		ship: [
			line("M30 24L30 74M60 6L60 74"),
			roof("M14 32Q26 22 38 26L42 64L14 64Z"),
			roof("M44 18Q60 4 78 12L84 64L46 64Z"),
			wall("M4 62L20 74L78 74L80 60L97 56L90 90L22 92Z"),
			line(
				"M14 43L40 43M14 54L41 54M45 30L80 30M45 42L82 42M46 53L83 53M20 82L90 81",
			),
		],
		skiff: [
			wall("M30 74L30 60L70 60L70 74Z"),
			roof("M24 62Q50 40 76 62Z"),
			wall("M6 68Q24 78 50 78Q76 78 94 68L82 92L18 92Z"),
			line("M84 54L94 92"),
		],
		beacon: [
			wall(taper({ x: 30, top: 54, w: 40, base: 92, inset: 5 })),
			wall(box({ x: 38, top: 34, w: 24, base: 55 })),
			roof(eaves({ cx: 50, base: 38, r: 28, h: 22, ridge: 7 })),
			line("M50 16L50 8M46 54L46 43L54 43L54 54M44 92L44 74L56 74L56 92"),
		],
	},
	// A merchantman, with a high roofed stern.
	indic: {
		ship: [
			line("M26 26L28 74M54 12L54 74"),
			roof("M8 54L38 16Q42 42 34 64Q22 54 8 54Z"),
			roof("M34 50L68 4Q74 38 62 64Q48 50 34 50Z"),
			wall("M4 68L18 76L72 76L72 54L94 50L90 90L24 92Z"),
			roof("M66 56L70 44L96 40L98 52Z"),
			line("M79 60L79 68M87 59L87 67M22 84L89 82"),
		],
		skiff: [
			wall("M34 76L34 62L66 62L66 76Z"),
			roof("M28 64Q50 44 72 64Z"),
			wall("M4 62Q18 77 36 77L64 77Q82 77 96 56Q92 92 68 92L34 92Q10 92 4 62Z"),
		],
		beacon: [
			wall(box({ x: 26, top: 80, w: 48, base: 92 })),
			wall(taper({ x: 37, top: 26, w: 26, base: 81, inset: 5 })),
			roof(FLAME),
			line("M30 40L70 40M28 52L72 52M26 64L74 64"),
		],
	},
	// An outrigger ship, with canted sails.
	stilted: {
		ship: [
			line("M32 24L34 74M66 14L64 74"),
			roof("M10 36L44 18L50 48L16 62Z"),
			roof("M48 28L82 4L92 40L56 60Z"),
			wall("M4 56Q14 74 28 75L74 75Q88 74 96 54Q94 86 74 88L28 88Q8 86 4 56Z"),
			line("M14 96L86 96M28 84L24 96M72 84L76 96"),
			fine("M22 32L28 56M34 26L40 52M62 20L70 52M72 13L81 46"),
		],
		skiff: [
			line("M44 30L44 78"),
			roof("M26 38L66 20L74 48L32 66Z"),
			wall("M6 68Q50 86 94 68Q84 90 64 90L36 90Q16 90 6 68Z"),
			line("M20 96L80 96M34 88L32 96M66 88L68 96"),
		],
		beacon: [
			line("M36 56L30 92M64 56L70 92M33 76L67 76"),
			wall(box({ x: 34, top: 38, w: 32, base: 58 })),
			roof("M20 24Q50 44 80 24L68 42L32 42Z"),
			line("M46 58L46 48L54 48L54 58"),
		],
	},
	// A raft, with a tent on its deck.
	yurt: {
		ship: [
			line("M76 14L76 80"),
			roof("M76 15L94 22L76 30Z"),
			wall(box({ x: 22, top: 62, w: 42, base: 80 })),
			roof(dome({ cx: 43, base: 64, r: 25, h: 24 })),
			wall(box({ x: 6, top: 78, w: 88, base: 91 })),
			line(
				"M39 78L39 68L47 68L47 78M20 78L20 91M35 78L35 91M50 78L50 91M65 78L65 91M80 78L80 91",
			),
		],
		skiff: [
			wall("M16 70L84 70Q84 92 64 92L36 92Q16 92 16 70Z"),
			line("M16 77L84 77M62 52L76 94"),
			fine("M34 78L38 91M50 78L50 91M66 78L62 91"),
		],
		beacon: MUD_LIGHT,
	},
	// A ship of bundled reeds.
	pyramid: {
		ship: [
			line("M36 14L48 74M60 14L48 74"),
			roof("M28 20L70 20L66 60L32 60Z"),
			wall(
				"M4 40Q10 72 30 74L70 74Q90 72 96 40Q102 92 70 92L30 92Q-2 92 4 40Z",
			),
			line("M20 72L18 90M34 75L34 91M50 75L50 91M66 75L66 91M80 72L82 90"),
			fine("M42 22L43 58M56 22L55 58M30 40L68 40"),
		],
		skiff: [
			wall("M4 54Q16 78 34 78L66 78Q84 78 96 54Q96 92 66 92L34 92Q4 92 4 54Z"),
			line("M28 78L28 91M43 79L43 91M57 79L57 91M72 78L72 91M58 56L70 84"),
		],
		beacon: [
			wall(taper({ x: 18, top: 72, w: 64, base: 92, inset: 5 })),
			wall(taper({ x: 28, top: 52, w: 44, base: 73, inset: 4 })),
			wall(box({ x: 38, top: 38, w: 24, base: 53 })),
			roof("M50 10Q64 26 57 38L43 38Q36 26 50 10Z"),
			line("M45 53L42 92M55 53L58 92"),
		],
	},
	// A great bark canoe, paddled by its crew.
	lodge: {
		ship: [
			line("M26 50L16 95M42 52L33 96M60 52L68 96M76 50L86 95"),
			wall(
				"M4 54Q2 62 12 74Q50 82 88 74Q98 62 96 54Q104 92 74 92L26 92Q-4 92 4 54Z",
			),
			line("M14 76Q50 84 86 76"),
			fine("M24 82L31 89L38 82L45 89L52 82L59 89L66 82L73 89"),
		],
		skiff: [
			wall(
				"M10 62Q12 74 22 78L78 78Q88 74 90 62Q96 92 70 92L30 92Q4 92 10 62Z",
			),
			line("M60 56L72 94"),
			fine("M30 82L36 89L42 82L48 89L54 82L60 89"),
		],
		beacon: FIRE_POSTS,
	},
	// A longship, with shields along its side.
	norse: {
		ship: [
			line("M50 8L50 76"),
			roof("M22 16L78 16Q84 36 76 56Q50 48 24 56Q16 36 22 16Z"),
			wall(
				"M4 40Q-2 30 10 32Q8 72 28 75L72 75Q92 72 90 32L97 38Q104 92 70 92L30 92Q-4 92 4 40Z",
			),
			line("M34 17Q30 36 35 52M50 17L50 50M66 17Q70 36 65 52"),
			wall([28, 43, 58, 73].map((x) => `M${x} 74a5 5 0 1 1 -0.1 0Z`).join("")),
		],
		skiff: [
			wall("M8 54Q12 76 30 77L70 77Q88 76 92 54Q98 92 68 92L32 92Q2 92 8 54Z"),
			line("M42 62L30 95M62 62L74 95M16 82L84 82"),
		],
		beacon: FIRE_POSTS,
	},
	// A coaster, with one tall sail and a lattice rail.
	japanese: {
		ship: [
			line("M50 4L50 74"),
			roof("M26 10L74 10L78 60L22 60Z"),
			wall("M6 54L20 72L76 72L80 56L96 52L88 90L26 92Z"),
			line("M38 11L36 59M50 11L50 59M62 11L64 59M18 80L90 79"),
			fine(
				"M28 73L28 80M36 73L36 80M44 73L44 80M52 73L52 80M60 73L60 80M68 73L68 80",
			),
		],
		skiff: [
			wall(box({ x: 32, top: 60, w: 34, base: 76 })),
			roof(eaves({ cx: 49, base: 62, r: 27, h: 14, ridge: 14 })),
			wall("M4 70L20 76L80 76L96 66L82 92L22 92Z"),
			line("M82 50L92 92"),
		],
		beacon: [
			wall(taper({ x: 26, top: 74, w: 48, base: 92, inset: 6 })),
			wall(taper({ x: 34, top: 50, w: 32, base: 75, inset: 3 })),
			wall(box({ x: 38, top: 32, w: 24, base: 51 })),
			roof(eaves({ cx: 50, base: 35, r: 26, h: 14, ridge: 10 })),
			line("M50 20L50 12M50 36L50 50M38 43L62 43"),
		],
	},
	// A ferry, with a carved prow and prayer flags.
	tibetan: {
		ship: [
			line("M50 12L50 74M50 14L12 54M50 14L88 62"),
			roof(
				"M40 24L46 20L46 30ZM28 37L35 31L36 42ZM17 49L23 43L25 54ZM56 21L62 27L55 31ZM68 35L74 42L66 45ZM78 48L84 55L76 58Z",
			),
			wall("M4 56L2 46L14 44L18 72L86 72L94 62L90 92L16 92Z"),
			line("M16 81L90 81M32 72L32 91M50 72L50 91M68 72L68 91"),
		],
		skiff: [
			wall("M16 68L84 68Q88 92 66 92L34 92Q12 92 16 68Z"),
			line("M16 76L84 76M58 50L72 94"),
			fine("M30 78L36 91M50 78L50 91M70 78L64 91"),
		],
		beacon: [
			wall(taper({ x: 24, top: 74, w: 52, base: 92, inset: 5 })),
			wall(dome({ cx: 50, base: 75, r: 20, h: 27 })),
			wall(box({ x: 42, top: 38, w: 16, base: 50 })),
			roof("M50 10Q62 27 56 38L44 38Q38 27 50 10Z"),
			line("M46 74L46 63L54 63L54 74"),
		],
	},
	// A double canoe, with crab-claw sails.
	polynesian: {
		ship: [
			line("M34 74L30 16M66 74L70 30"),
			roof("M36 72Q4 44 14 8Q30 34 54 14Q58 48 36 72Z"),
			roof("M66 72Q48 54 56 34Q68 48 88 32Q90 56 66 72Z"),
			wall("M2 64Q16 76 50 76Q84 76 98 64Q90 84 70 84L30 84Q10 84 2 64Z"),
			wall("M6 78Q20 86 50 86Q80 86 94 78Q86 95 68 95L32 95Q14 95 6 78Z"),
		],
		skiff: [
			line("M46 78L42 26"),
			roof("M46 76Q16 52 28 18Q42 42 66 24Q70 54 46 76Z"),
			wall("M8 70Q50 86 92 70Q82 90 64 90L36 90Q18 90 8 70Z"),
			line("M20 96L80 96M34 88L32 96M66 88L68 96"),
		],
		beacon: [
			wall(taper({ x: 24, top: 82, w: 52, base: 92, inset: 4 })),
			wall(box({ x: 40, top: 36, w: 20, base: 83 })),
			roof("M50 8Q63 24 58 36L42 36Q37 24 50 8Z"),
			line(
				"M40 54L60 54M40 70L60 70M46 43L46 47M54 43L54 47M46 60L46 64M54 60L54 64",
			),
		],
	},
	pueblo: PUEBLO_GLYPHS.harbour,
	rockcut: ROCKCUT_GLYPHS.harbour,
	towerhouse: TOWERHOUSE_GLYPHS.harbour,
	andean: ANDEAN_GLYPHS.harbour,
	arctic: ARCTIC_GLYPHS.harbour,
}

/** Styles that build their jetties of stone, and those that set narrow ones on posts. */
const STONE_JETTIES: ReadonlySet<SettlementStyle> = new Set([
	"mediterranean",
	"domed",
	"indic",
	"pyramid",
	"rockcut",
	"towerhouse",
	"andean",
])
const POST_JETTIES: ReadonlySet<SettlementStyle> = new Set([
	"thatched",
	"pagoda",
	"stilted",
	"lodge",
	"japanese",
	"polynesian",
	"arctic",
])

export const HARBOUR_GLYPHS = {
	harbours: HARBOURS,
	stoneJetties: STONE_JETTIES,
	postJetties: POST_JETTIES,
}
