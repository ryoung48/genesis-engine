import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { ANDEAN_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/andean"
import { ARCTIC_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/arctic"
import { PUEBLO_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/pueblo"
import { ROCKCUT_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/rockcut"
import { TOWERHOUSE_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harsh-lands/towerhouse"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type {
	Glyph,
	RampartGlyphs,
} from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const { arch, battlement, box, cone, dome, eaves, palisade, taper, uprights } =
	SHAPES
const { wall, roof, line } = PARTS

const GATEWAY = line(arch({ cx: 50, base: 92, r: 11, h: 28 }))
const SQUARE_TOWER: Glyph = [
	wall(battlement({ x: 28, top: 26, w: 44, base: 92, teeth: 3, tooth: 8 })),
	line("M28 42L72 42M50 54L50 66"),
]

const STONE: RampartGlyphs = {
	turret: SQUARE_TOWER,
	spire: [
		wall(box({ x: 32, top: 34, w: 36, base: 92 })),
		roof(cone({ cx: 50, base: 36, r: 26, h: 17 })),
		line("M32 50L68 50M50 60L50 72"),
	],
	gate: [
		wall(battlement({ x: 26, top: 46, w: 48, base: 92, teeth: 4, tooth: 7 })),
		wall(battlement({ x: 8, top: 30, w: 24, base: 92, teeth: 2, tooth: 8 })),
		wall(battlement({ x: 68, top: 30, w: 24, base: 92, teeth: 2, tooth: 8 })),
		GATEWAY,
	],
}

const TENT_ROOFED: RampartGlyphs = {
	turret: [
		wall(taper({ x: 28, top: 44, w: 44, base: 92, inset: 3 })),
		roof(cone({ cx: 50, base: 46, r: 28, h: 30 })),
		line("M44 56L44 64M56 56L56 64"),
	],
	spire: [
		wall(box({ x: 31, top: 46, w: 38, base: 92 })),
		roof(cone({ cx: 50, base: 48, r: 25, h: 40 })),
		line("M50 8L50 1M50 58L50 68"),
	],
	gate: [
		wall(battlement({ x: 10, top: 58, w: 80, base: 92, teeth: 7, tooth: 6 })),
		wall(box({ x: 30, top: 40, w: 40, base: 92 })),
		roof(cone({ cx: 50, base: 42, r: 28, h: 34 })),
		GATEWAY,
	],
}

const DOMED: RampartGlyphs = {
	turret: [
		wall(taper({ x: 27, top: 42, w: 46, base: 92, inset: 4 })),
		roof(dome({ cx: 50, base: 44, r: 21, h: 20 })),
		line("M50 24L50 17M28 58L72 58"),
	],
	spire: [
		wall(taper({ x: 30, top: 34, w: 40, base: 92, inset: 3 })),
		roof(dome({ cx: 50, base: 36, r: 20, h: 22 })),
		line("M50 14L50 6M50 48L50 60"),
	],
	gate: [
		wall(taper({ x: 8, top: 48, w: 22, base: 92, inset: 3 })),
		roof(dome({ cx: 19, base: 49, r: 10, h: 12 })),
		wall(taper({ x: 70, top: 48, w: 22, base: 92, inset: 3 })),
		roof(dome({ cx: 81, base: 49, r: 10, h: 12 })),
		wall(battlement({ x: 26, top: 36, w: 48, base: 92, teeth: 5, tooth: 5 })),
		line(arch({ cx: 50, base: 92, r: 13, h: 36 })),
	],
}

const MUD: RampartGlyphs = {
	turret: [
		wall(taper({ x: 24, top: 34, w: 52, base: 92, inset: 9 })),
		line("M34 48L66 48M36 34L36 27M50 34L50 27M64 34L64 27"),
	],
	spire: [
		wall(taper({ x: 26, top: 26, w: 48, base: 92, inset: 9 })),
		line("M34 42L66 42M31 58L69 58M38 26L38 18M50 26L50 18M62 26L62 18"),
	],
	gate: [
		wall(box({ x: 26, top: 52, w: 48, base: 92 })),
		wall(taper({ x: 6, top: 34, w: 30, base: 92, inset: 6 })),
		wall(taper({ x: 64, top: 34, w: 30, base: 92, inset: 6 })),
		line("M42 92L42 68L58 68L58 92M21 34L21 27M79 34L79 27"),
	],
}

const GATEHOUSE: RampartGlyphs = {
	turret: [
		wall(taper({ x: 24, top: 58, w: 52, base: 92, inset: 4 })),
		wall(box({ x: 34, top: 44, w: 32, base: 59 })),
		roof(eaves({ cx: 50, base: 48, r: 31, h: 22, ridge: 12 })),
	],
	spire: [
		wall(taper({ x: 24, top: 62, w: 52, base: 92, inset: 4 })),
		wall(box({ x: 32, top: 48, w: 36, base: 63 })),
		roof(eaves({ cx: 50, base: 52, r: 33, h: 14, ridge: 18 })),
		wall(box({ x: 38, top: 28, w: 24, base: 39 })),
		roof(eaves({ cx: 50, base: 31, r: 26, h: 19, ridge: 8 })),
	],
	gate: [
		wall(taper({ x: 6, top: 60, w: 88, base: 92, inset: 5 })),
		wall(box({ x: 26, top: 42, w: 48, base: 61 })),
		roof(eaves({ cx: 50, base: 47, r: 42, h: 24, ridge: 22 })),
		GATEWAY,
		line("M38 50L38 60M50 50L50 60M62 50L62 60"),
	],
}

const LOGS = { x: 30, top: 34, w: 40, base: 92, teeth: 4, tooth: 9 }
const GATE_LOGS = { x: 6, top: 50, w: 88, base: 92, teeth: 9, tooth: 8 }
const TIMBER: RampartGlyphs = {
	turret: [wall(palisade(LOGS)), line(uprights({ ...LOGS, top: 44 }))],
	spire: [
		line("M34 56L30 92M66 56L70 92M34 74L66 74M36 58L68 92"),
		wall(box({ x: 30, top: 42, w: 40, base: 58 })),
		roof(cone({ cx: 50, base: 42, r: 28, h: 24 })),
	],
	gate: [
		wall(palisade(GATE_LOGS)),
		line(uprights({ ...GATE_LOGS, top: 60 })),
		wall(box({ x: 30, top: 34, w: 8, base: 92 })),
		wall(box({ x: 62, top: 34, w: 8, base: 92 })),
		roof(box({ x: 24, top: 38, w: 52, base: 47 })),
		wall(box({ x: 38, top: 60, w: 24, base: 92 })),
		line("M50 60L50 92"),
	],
}

const BANDED: RampartGlyphs = {
	turret: [
		wall(taper({ x: 24, top: 38, w: 52, base: 92, inset: 7 })),
		roof(box({ x: 28, top: 30, w: 44, base: 42 })),
		line("M50 52L50 62"),
	],
	spire: [
		wall(taper({ x: 26, top: 30, w: 48, base: 92, inset: 7 })),
		roof(box({ x: 30, top: 22, w: 40, base: 34 })),
		line("M50 22L50 6L64 11L50 16M50 46L50 58"),
	],
	gate: [
		wall(box({ x: 28, top: 56, w: 44, base: 92 })),
		roof(box({ x: 26, top: 50, w: 48, base: 60 })),
		wall(taper({ x: 5, top: 40, w: 32, base: 92, inset: 5 })),
		roof(box({ x: 8, top: 33, w: 26, base: 44 })),
		wall(taper({ x: 63, top: 40, w: 32, base: 92, inset: 5 })),
		roof(box({ x: 66, top: 33, w: 26, base: 44 })),
		line("M43 92L43 70L57 70L57 92"),
	],
}

const BLOCKS: RampartGlyphs = {
	turret: [
		wall(taper({ x: 22, top: 58, w: 56, base: 92, inset: 5 })),
		wall(taper({ x: 30, top: 38, w: 40, base: 59, inset: 4 })),
		line("M26 74L74 74"),
	],
	spire: [
		wall(taper({ x: 22, top: 62, w: 56, base: 92, inset: 5 })),
		wall(box({ x: 34, top: 42, w: 32, base: 63 })),
		roof(box({ x: 29, top: 30, w: 42, base: 44 })),
		line("M45 62L45 51L55 51L55 62"),
	],
	gate: [
		wall(taper({ x: 6, top: 54, w: 36, base: 92, inset: 5 })),
		wall(taper({ x: 58, top: 54, w: 36, base: 92, inset: 5 })),
		roof(box({ x: 20, top: 40, w: 60, base: 55 })),
		line("M8 74L39 74M61 74L92 74"),
	],
}

/** What stands along the walls of each style. Gabled towns have drawings of their own. */
const RAMPARTS: Record<Exclude<SettlementStyle, "gabled">, RampartGlyphs> = {
	mediterranean: STONE,
	onion: TENT_ROOFED,
	domed: DOMED,
	mudbrick: MUD,
	thatched: TIMBER,
	pagoda: GATEHOUSE,
	indic: DOMED,
	stilted: TIMBER,
	yurt: MUD,
	pyramid: BLOCKS,
	lodge: TIMBER,
	norse: TIMBER,
	japanese: GATEHOUSE,
	tibetan: BANDED,
	polynesian: TIMBER,
	pueblo: PUEBLO_GLYPHS.ramparts,
	rockcut: ROCKCUT_GLYPHS.ramparts,
	towerhouse: TOWERHOUSE_GLYPHS.ramparts,
	andean: ANDEAN_GLYPHS.ramparts,
	arctic: ARCTIC_GLYPHS.ramparts,
}

/** Styles that wall their towns with logs. */
const TIMBERED: ReadonlySet<SettlementStyle> = new Set(
	(Object.keys(RAMPARTS) as (keyof typeof RAMPARTS)[]).filter(
		(style) => RAMPARTS[style] === TIMBER,
	),
)

export const RAMPART_GLYPHS = { ramparts: RAMPARTS, timbered: TIMBERED }
