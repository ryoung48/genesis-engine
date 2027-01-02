import { GLYPH_PART } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/parts"
import type {
	Glyph,
	HillLayer,
	Stand,
} from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/types"
import type { HillIconKind } from "@/ui/genesis/shared/terrain-icons/types"

const { shaded, line, fine, silhouette, shadow } = GLYPH_PART

/** A far hump with a nearer one lapping over it; `lift` raises the crests. */
const back = (lift: number): Glyph => [
	silhouette(`M34 70Q64 ${22 - lift} 98 72Z`),
	shadow(`M66 ${47 - lift / 2}Q84 52 98 72L76 72Z`, GLYPH_PART.cliff),
	line(`M34 70Q64 ${22 - lift} 98 72`),
]
const front = (lift: number): Glyph => [
	silhouette(`M2 82Q32 ${34 - lift} 70 82Z`),
	line(`M2 82Q32 ${34 - lift} 70 82`),
]

/** Where trees stand on each hump: up the far one, then over the near one. */
const farStands = (lift: number): readonly Stand[] => [
	[58, 54 - lift / 2],
	[76, 55 - lift / 2],
	[87, 71],
]
const nearStands = (lift: number): readonly Stand[] => [
	[32, 68 - lift / 2],
	[49, 74],
	[16, 82],
	[34, 87],
	[63, 85],
]

const wooded = (tree: "oak" | "spruce", lift: number): readonly HillLayer[] => [
	{ ground: back(lift), tree, stands: farStands(lift) },
	{ ground: front(lift), tree, stands: nearStands(lift) },
]

const boulder = (x: number, y: number, r: number): Glyph => [
	shaded(
		`M${x - r} ${y}L${x - r * 0.7} ${y - r}L${x + r * 0.2} ${y - r * 1.3}L${x + r} ${y - r * 0.5}L${x + r * 0.9} ${y}Z`,
	),
]
/** Broken crests, bare rock and fallen stones. */
const rocky = (lift: number): Glyph => [
	silhouette(
		`M34 70L46 52L52 ${44 - lift}L58 46L64 ${32 - lift}L72 42L78 ${40 - lift}L86 56L98 72Z`,
	),
	shadow(
		`M64 ${32 - lift}L72 42L78 ${40 - lift}L86 56L98 72L74 72L72 52Z`,
		GLYPH_PART.cliff,
	),
	line(
		`M34 70L46 52L52 ${44 - lift}L58 46L64 ${32 - lift}L72 42L78 ${40 - lift}L86 56L98 72`,
	),
	fine(`M64 ${32 - lift}L60 50L64 62M52 ${44 - lift}L50 60`),
	silhouette(
		`M2 82L14 66L22 ${58 - lift}L28 61L34 ${47 - lift}L44 58L50 ${56 - lift}L58 70L70 82Z`,
	),
	shadow(
		`M34 ${47 - lift}L44 58L50 ${56 - lift}L58 70L70 82L46 82L42 66Z`,
		GLYPH_PART.cliff,
	),
	line(
		`M2 82L14 66L22 ${58 - lift}L28 61L34 ${47 - lift}L44 58L50 ${56 - lift}L58 70L70 82`,
	),
	fine(`M34 ${47 - lift}L30 64L34 74M22 ${58 - lift}L20 72M14 74h10`),
	...boulder(16, 90, 6),
	...boulder(30, 88, 4),
	...boulder(66, 90, 7),
	...boulder(80, 84, 4),
]

/** Bare rounded humps. */
const plain = (lift: number): Glyph => [...back(lift), ...front(lift)]

const bare = (ground: Glyph): readonly HillLayer[] => [
	{ ground, tree: null, stands: [] },
]

export const HILL_GLYPHS: Record<
	HillIconKind,
	readonly (readonly HillLayer[])[]
> = {
	hill: [plain(0), plain(8), plain(-6)].map(bare),
	hillWooded: [wooded("oak", 0), wooded("oak", 8)],
	hillPine: [wooded("spruce", 0), wooded("spruce", 8)],
	hillRocky: [rocky(0), rocky(8), rocky(-4)].map(bare),
}
