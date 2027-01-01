import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { ANDEAN_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/andean"
import { ARCTIC_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/arctic"
import { PUEBLO_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/pueblo"
import { ROCKCUT_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/rockcut"
import { TOWERHOUSE_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/towerhouse"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const { box, dome, saddle } = SHAPES
const { wall, roof, line, fine } = PARTS

/** River barges of each style, which carry their load low. They float on the line at 92 with the bow to the right. */
const BARGES: Record<SettlementStyle, Glyph> = {
	// A flat-bottomed barge, with a cabin aft and barrels before it.
	gabled: [
		wall(box({ x: 14, top: 58, w: 24, base: 74 })),
		roof("M10 60L16 46L36 46L42 60Z"),
		wall(
			"M48 74L48 60L60 60L60 74ZM60 74L60 60L72 60L72 74ZM54 60L54 48L66 48L66 60Z",
		),
		wall("M4 70L90 72L98 64L90 92L12 92Z"),
		line("M8 80L92 81M4 62L0 90"),
	],
	// A river boat with a raised stern post, laden with jars.
	mediterranean: [
		line("M80 74L80 34M80 36L98 66"),
		roof(
			"M30 72Q24 56 34 50L40 50Q50 56 44 72ZM50 72Q44 56 54 50L60 50Q70 56 64 72Z",
		),
		line("M33 48L41 48M53 48L61 48"),
		wall("M4 42Q2 72 18 73L82 73Q92 72 97 62Q96 92 78 92L24 92Q2 92 4 42Z"),
		line("M14 81L88 81"),
	],
	// A broad boat of tarred planks, with a log cabin amidships.
	onion: [
		wall(box({ x: 30, top: 54, w: 36, base: 74 })),
		roof("M24 56L48 36L72 56Z"),
		line("M30 64L66 64M44 74L44 64M12 62L0 94M82 60L74 72"),
		wall("M2 62Q10 72 22 72L78 72Q90 72 98 62Q96 92 76 92L24 92Q4 92 2 62Z"),
		line("M10 82L90 82"),
	],
	// A raft of planks over blown-up skins, piled with bales.
	domed: [
		roof(
			"M22 70L22 54Q30 48 38 54L38 70ZM38 70L38 54Q46 48 54 54L54 70ZM30 52Q38 36 46 52Z",
		),
		line("M74 70L74 46M66 46L82 46M22 62L54 62"),
		wall(
			"M4 84A8 9 0 1 1 20 84A8 9 0 1 1 4 84ZM23 84A8 9 0 1 1 39 84A8 9 0 1 1 23 84ZM42 84A8 9 0 1 1 58 84A8 9 0 1 1 42 84ZM61 84A8 9 0 1 1 77 84A8 9 0 1 1 61 84ZM80 84A8 9 0 1 1 96 84A8 9 0 1 1 80 84Z",
		),
		wall(box({ x: 3, top: 69, w: 94, base: 77 })),
	],
	// A long slender boat with a mat roof on hoops.
	mudbrick: [
		roof("M18 74L18 62Q48 44 78 62L78 74Z"),
		line("M33 55L33 74M48 53L48 74M63 55L63 74"),
		wall("M0 54Q16 73 34 73L66 73Q84 73 100 54Q92 92 66 92L34 92Q8 92 0 54Z"),
		fine("M22 79L30 88M36 79L44 88M50 79L58 88M64 79L72 88"),
	],
	// A great dugout heaped with baskets, and a pole to push it along.
	thatched: [
		line("M14 30L24 92"),
		roof(
			"M34 74Q32 58 42 58Q52 58 50 74ZM52 74Q50 58 60 58Q70 58 68 74ZM43 60Q42 46 51 46Q60 46 59 60Z",
		),
		wall("M0 66Q50 82 100 66Q90 92 66 92L34 92Q10 92 0 66Z"),
		fine("M36 65L49 65M54 65L67 65"),
	],
	// A canal barge with square ends and a row of mat roofs.
	pagoda: [
		wall("M12 74L12 62L82 62L82 74Z"),
		roof("M8 64Q24 42 40 64ZM32 64Q48 42 64 64ZM56 64Q72 42 88 64Z"),
		wall("M0 62L10 72L90 72L100 60L92 92L8 92Z"),
		line("M8 82L94 82M24 72L24 64M48 72L48 64M72 72L72 64"),
	],
	// A houseboat with a high stern, under a thatched ridge.
	indic: [
		wall(box({ x: 24, top: 56, w: 48, base: 76 })),
		roof("M18 58Q22 44 32 40Q48 34 64 40Q74 44 78 58Q48 50 18 58Z"),
		line("M36 62L36 76M48 60L48 76M60 62L60 76M10 44L4 92"),
		wall("M4 46Q14 74 34 75L70 75Q88 74 98 58Q94 92 70 92L32 92Q6 92 4 46Z"),
		line("M16 83L88 83"),
	],
	// A round-bellied rice barge, roofed over from end to end.
	stilted: [
		roof("M14 70Q16 42 50 42Q84 42 86 70Z"),
		line("M30 47L28 70M50 42L50 70M70 47L72 70"),
		wall("M2 58Q12 69 26 69L74 69Q88 69 98 58Q98 92 70 93L30 93Q2 92 2 58Z"),
		line("M8 76Q50 84 92 76"),
	],
	// A log raft that carries a tent and bundles of felt.
	yurt: [
		wall(box({ x: 18, top: 56, w: 36, base: 76 })),
		roof(dome({ cx: 36, base: 57, r: 21, h: 17 })),
		line("M31 76L31 62L41 62L41 76M92 50L98 94"),
		roof("M60 76Q58 62 68 62Q78 62 76 76ZM74 76Q72 64 81 64Q90 64 88 76Z"),
		wall("M2 76L98 76L98 92L2 92Z"),
		line("M2 84L98 84M24 76L24 92M74 76L74 92"),
	],
	// A punt with upswept square ends, under a canopy on posts.
	pyramid: [
		line("M24 74L24 50M42 74L42 46M60 74L60 46M78 74L78 50"),
		roof("M16 54Q50 28 86 54L80 56Q50 40 22 56Z"),
		wall("M30 74L30 64L42 64L42 74ZM58 74L58 64L72 64L72 74Z"),
		wall("M0 62L8 60L22 73L78 73L92 60L100 62L84 92L16 92Z"),
		line("M14 82L86 82"),
	],
	// A freight canoe of bark with curled ends.
	lodge: [
		roof("M30 76Q28 60 40 60Q50 60 48 76ZM50 76Q48 56 60 56Q72 56 70 76Z"),
		line("M30 68L48 68M50 66L70 66"),
		wall(
			"M10 50Q0 52 2 66Q4 92 30 92L70 92Q96 92 98 66Q100 52 90 50Q90 74 70 75L30 75Q10 74 10 50Z",
		),
		fine("M22 77L22 90M36 77L36 90M50 77L50 90M64 77L64 90M78 77L78 90"),
	],
	// A clinker-built boat with a curled stem and a low square sail.
	norse: [
		line("M46 24L46 74"),
		roof("M24 32L68 32Q74 46 68 62L24 62Q30 46 24 32Z"),
		fine("M35 32Q40 46 35 62M57 32Q63 46 57 62"),
		wall(
			"M6 48Q8 73 28 74L72 74Q92 73 92 48Q88 40 96 40Q102 46 99 62Q94 92 70 92L30 92Q0 92 6 48Z",
		),
		line("M8 80L92 80M16 86L84 86"),
	],
	// A shallow boat with a long rising bow and one narrow sail.
	japanese: [
		line("M38 20L38 74"),
		roof("M26 22L52 22L52 62L26 62Z"),
		fine("M35 22L35 62M43 22L43 62"),
		wall("M58 74L58 60L66 60L66 74ZM66 74L66 60L74 60L74 74Z"),
		wall("M2 70L64 74L100 54L82 92L10 92Z"),
		line("M6 80L84 82"),
	],
	// A box-sided ferry with a carved horse's head.
	tibetan: [
		wall("M76 74Q76 54 82 44L80 34L88 40Q98 46 99 54L90 56Q88 66 92 74Z"),
		roof("M20 74L20 60L36 60L36 74ZM40 74L40 56L58 56L58 74Z"),
		line("M28 60L28 74M49 56L49 74M10 54L2 92"),
		wall("M4 72L94 72L90 92L10 92Z"),
		line("M6 82L92 82M34 72L34 92M64 72L64 92"),
	],
	// A raft of bamboo with turned-up ends and a small thatched shelter.
	polynesian: [
		line("M28 78L28 56M58 78L58 56"),
		roof(saddle({ cx: 43, base: 62, r: 27, h: 22, ridge: 18 })),
		roof("M68 78Q66 64 75 64Q84 64 82 78Z"),
		wall("M0 66Q14 76 30 77L70 77Q88 76 100 64Q96 90 74 92L26 92Q4 90 0 66Z"),
		line("M6 78Q24 84 50 84Q78 84 94 77M34 77L34 92M66 77L66 92"),
	],
	pueblo: PUEBLO_GLYPHS.barge,
	rockcut: ROCKCUT_GLYPHS.barge,
	towerhouse: TOWERHOUSE_GLYPHS.barge,
	andean: ANDEAN_GLYPHS.barge,
	arctic: ARCTIC_GLYPHS.barge,
}

export const BARGE_GLYPHS = { barges: BARGES }
