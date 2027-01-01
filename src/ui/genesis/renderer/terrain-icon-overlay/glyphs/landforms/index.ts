import { GLYPH_PART } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/types"
import type { Shading } from "@/ui/genesis/renderer/terrain-icon-overlay/pen/types"
import type { LandformIconKind } from "@/ui/genesis/shared/terrain-icons/types"

const { outlined, shaded, line, fine, silhouette, shadow, crown } = GLYPH_PART

const WALL: Shading = {
	tone: 0.55,
	from: [0.5, 0],
	to: [0.5, 1],
	lines: null,
}
const DEPTH: Shading = { tone: 0.8, from: [0.5, 0], to: [0.5, 1], lines: null }

/** Two lips running into the distance, their walls dropping to a thread of water. */
const canyon = (bend: number): Glyph => [
	shadow(
		`M4 40Q30 36 ${42 + bend} 48Q52 60 44 80L32 82Q40 62 ${28 + bend} 56Q16 52 6 58Z`,
		WALL,
	),
	shadow(
		`M26 26Q56 30 ${62 + bend} 46Q70 58 92 62L90 74Q62 70 56 56Q50 40 22 34Z`,
		WALL,
	),
	line(`M4 40Q30 36 ${42 + bend} 48Q52 60 44 80`),
	line(`M26 26Q56 30 ${62 + bend} 46Q70 58 94 62`),
	fine(`M16 31Q46 34 ${53 + bend} 50Q62 66 68 80`),
	fine("M10 43v11M21 41v8M31 43v12M46 63v10M46 35v9M68 55v12M81 61v9"),
]

const gorge = (lean: number): Glyph => [
	silhouette(`M4 76L18 36L34 30L${44 + lean} 44L46 76Z`),
	silhouette(`M54 76L${56 + lean} 40L68 24L84 34L96 76Z`),
	shadow(`M34 30L${44 + lean} 44L46 76L30 76Z`, GLYPH_PART.cliff),
	shadow("M84 34L96 76L76 76L72 44Z", GLYPH_PART.cliff),
	line(`M4 76L18 36L34 30L${44 + lean} 44L46 76`),
	line(`M54 76L${56 + lean} 40L68 24L84 34L96 76`),
	fine("M18 36l6 16l-4 12M68 24l-4 18l4 14M49 46q3 8 0 14t1 20"),
	fine("M47 58q4 6 2 16M52 60q-2 8 2 18M40 82q10-5 20 0"),
]

const waterfall = (width: number): Glyph => [
	silhouette("M6 70L14 30L38 24L62 26L88 32L94 72Z"),
	shadow(`M${50 + width} 28L88 32L94 70L${52 + width} 72Z`, WALL),
	shadow(`M14 30L${50 - width} 26L${48 - width} 72L6 70Z`, WALL),
	line(`M6 70L14 30L${50 - width} 24M${50 + width} 25L88 32L94 72`),
	line(`M${50 - width} 24L${48 - width} 72M${50 + width} 25L${52 + width} 72`),
	fine(`M${50 - width / 3} 30V66M${50 + width / 3} 34V70M50 44V60`),
	line(
		"M30 76q6-9 14-2q6-10 14 0q8-7 13 2M18 84q10-5 20 0M58 86q10-6 22-1M36 92q12-4 26 0",
	),
]

const seaCliffs = (step: number): Glyph => [
	silhouette("M4 34Q30 26 56 32L72 30L76 76L6 74Z"),
	shadow("M8 38Q30 32 56 36L72 32L76 76L6 74Z", WALL),
	line("M4 34Q30 26 56 32L72 30L76 72"),
	line("M8 40Q30 34 56 38L70 34"),
	line(`M16 40l-2 ${24 + step}l4 10M44 37l-3 ${22 + step}l5 12`),
	fine(`M30 39l2 ${18 + step}M58 39l1 22M66 38l-1 14`),
	shaded("M82 78L84 48L90 42L94 52L96 78Z"),
	line("M2 80q8-6 16 0q8-6 16 0q8-6 16 0M54 84q8-6 16 0q8-6 16 0q6-5 12 0"),
]

const towerKarst = (tall: number): Glyph => {
	const tower = (x: number, y: number, w: number) =>
		`M${x - w} 78Q${x - w * 0.8} ${y + 10} ${x - w * 0.6} ${y + 4}Q${x} ${y - 8} ${x + w * 0.6} ${y + 4}Q${x + w * 0.8} ${y + 14} ${x + w} 78Z`
	return [
		shaded(tower(30, 22 - tall, 15)),
		shaded(tower(74, 34 - tall, 13)),
		shaded(tower(52, 46 - tall, 14)),
		fine(
			`M24 ${40 - tall}v18M34 ${34 - tall}v14M48 ${60 - tall}v12M72 ${46 - tall}v18M78 ${56 - tall}v12`,
		),
		fine("M22 24q4-6 9-1q4-5 8 2M68 36q4-6 9 0M8 84q10-4 22 0M62 86q12-5 28 0"),
	]
}

const stoneForest = (sway: number): Glyph => {
	const needle = (x: number, y: number) =>
		`M${x - 7} 80L${x - 4 + sway} ${y + 12}L${x + sway} ${y}L${x + 3} ${y + 10}L${x + 4 + sway} ${y + 6}L${x + 8} 80Z`
	return [
		...[
			[22, 38],
			[50, 22],
			[76, 34],
			[36, 46],
			[64, 48],
		].map(([x, y]) => shaded(needle(x, y))),
		fine("M22 52v20M50 34v26M76 46v22M36 58v16M64 60v14M6 84h18M76 86h20"),
	]
}

const sinkholes = (shift: number): Glyph => {
	const hole = (x: number, y: number, r: number) => [
		shadow(
			`M${x - r} ${y}Q${x} ${y - r * 0.5} ${x + r} ${y}Q${x} ${y + r * 0.8} ${x - r} ${y}Z`,
			DEPTH,
		),
		line(
			`M${x - r} ${y}Q${x} ${y - r * 0.7} ${x + r} ${y}Q${x} ${y + r * 0.8} ${x - r} ${y}`,
		),
		fine(
			`M${x - r * 0.7} ${y - 2}v${r * 0.4}M${x + r * 0.6} ${y - 2}v${r * 0.3}`,
		),
	]
	return [
		silhouette(
			"M6 52Q34 16 66 28Q96 28 92 50Q96 80 60 82Q34 92 20 74Q2 68 6 52Z",
		),
		...hole(32 + shift, 46, 22),
		...hole(70 - shift, 64, 17),
		...hole(38, 78, 10),
		...hole(76, 38, 9),
	]
}

const cave = (rise: number): Glyph => [
	silhouette(`M8 78Q14 ${34 - rise} 46 ${28 - rise}Q80 ${32 - rise} 94 78Z`),
	shadow(`M58 ${30 - rise}Q82 ${38 - rise} 94 78L70 78Z`, GLYPH_PART.cliff),
	line(`M8 78Q14 ${34 - rise} 46 ${28 - rise}Q80 ${32 - rise} 94 78`),
	{
		...outlined("M34 78Q34 52 48 50Q62 52 64 78Z"),
		shading: { ...DEPTH, tone: 1, to: [0.5, 2] },
	},
	fine("M40 54l2 7l3-8M52 52l2 8l3-6M22 56l8-6M20 66l8-4M72 54l-6-4M30 84h40"),
]

/** Gullies fanning down soft rock. */
const badlands = (shift: number): Glyph => {
	const mound = (x: number, y: number, w: number) => {
		const down = 78 - y
		return [
			silhouette(
				`M${x - w} 80Q${x - w * 0.5} ${y + 6} ${x} ${y}Q${x + w * 0.5} ${y + 6} ${x + w} 80Z`,
			),
			shadow(
				`M${x} ${y}Q${x + w * 0.5} ${y + 6} ${x + w} 80L${x + w * 0.1} 80Z`,
				GLYPH_PART.cliff,
			),
			line(
				`M${x - w} 80Q${x - w * 0.5} ${y + 6} ${x} ${y}Q${x + w * 0.5} ${y + 6} ${x + w} 80`,
			),
			fine(
				`M${x} ${y + 3}q${-w * 0.1} ${down * 0.35} ${-w * 0.35} ${down * 0.55}t${-w * 0.25} ${down * 0.4}M${x - w * 0.3} ${y + down * 0.55}q${w * 0.1} ${down * 0.2} ${w * 0.05} ${down * 0.42}M${x} ${y + down * 0.3}q${w * 0.15} ${down * 0.3} ${w * 0.05} ${down * 0.65}`,
			),
		]
	}
	return [
		...mound(30 + shift, 34, 24),
		...mound(72 - shift, 40, 23),
		...mound(50, 54, 22),
		fine("M6 86l14-3l8 5M60 88l10-5l18 2"),
	]
}

const geyser = (lean: number): Glyph => [
	line(
		`M46 72Q44 44 ${34 + lean} 26Q30 18 22 22M50 72Q50 40 ${50 + lean} 12M54 72Q56 44 ${66 + lean} 26Q70 18 78 22`,
	),
	fine(
		`M48 60Q46 44 ${40 + lean} 34M52 60Q54 44 ${60 + lean} 32M${42 + lean} 12q-6-4-2-9M${58 + lean} 12q8-2 6-9M22 30v6M80 30v7M30 40v5M72 42v5`,
	),
	shaded("M20 82Q34 66 50 72Q66 66 80 82Z"),
	line("M8 86q14-5 28 0M64 88q14-6 28-1M38 90h24"),
]

const crater = (tilt: number): Glyph => [
	shadow(`M16 54Q50 ${34 - tilt} 84 54Q70 48 50 47Q30 48 16 54Z`, DEPTH),
	shadow(
		`M16 54Q50 ${80 + tilt} 84 54Q94 66 72 76Q50 84 28 76Q8 66 16 54Z`,
		WALL,
	),
	line(
		`M16 54Q50 ${28 - tilt} 84 54Q50 ${80 + tilt} 16 54M4 62Q14 84 50 86Q86 84 96 60`,
	),
	fine(
		"M46 60L50 52L55 60M24 58l-8 10M34 66l-4 12M50 68v14M66 66l5 11M78 58l9 9M8 44l8 5M92 44l-8 5",
	),
]

const caldera = (island: number): Glyph => [
	silhouette("M2 70L20 44Q50 24 80 42L98 70Q50 92 2 70Z"),
	shadow("M22 48Q50 34 78 46Q70 66 50 66Q30 66 22 48Z", DEPTH),
	shadow("M80 42L98 70Q76 82 60 82L72 64Z", GLYPH_PART.cliff),
	line("M2 70L20 44Q50 24 80 42L98 70"),
	line("M20 44Q30 66 50 66Q70 66 80 42"),
	line(
		`M${44 + island} 58L${50 + island} 46L${57 + island} 58M${50 + island} 46q-6-6 0-12t0-11`,
	),
	fine(
		"M14 58l-4 14M28 62l-2 16M44 68l-2 14M58 68l2 13M12 50l10-2M30 54h8M62 56h10",
	),
]

const lavaLake = (swell: number): Glyph => [
	shaded(
		`M8 62Q12 40 ${36 + swell} 42Q52 30 70 42Q94 44 92 62Q88 82 60 80Q40 90 24 78Q8 76 8 62Z`,
	),
	line(
		`M26 58l10-6l8 8l12-4l6 10l14-4M44 60l-4 12M56 56l2-12M62 66l-6 10M30 55l-12 4`,
	),
	fine(`M34 34q-6-8 0-14t0-12M${62 + swell} 32q6-7 0-13t1-11`),
	outlined(crown({ x: 70, y: 56, rx: 5, ry: 3, bumps: 4 })),
]

export const LANDFORM_GLYPHS: Record<LandformIconKind, readonly Glyph[]> = {
	canyon: [canyon(0), canyon(6)],
	gorge: [gorge(0), gorge(-3)],
	waterfall: [waterfall(10), waterfall(15)],
	seaCliffs: [seaCliffs(0), seaCliffs(5)],
	towerKarst: [towerKarst(0), towerKarst(8)],
	stoneForest: [stoneForest(2), stoneForest(-2)],
	sinkholes: [sinkholes(0), sinkholes(7)],
	cave: [cave(0), cave(8)],
	badlands: [badlands(0), badlands(5)],
	geyser: [geyser(0), geyser(6)],
	crater: [crater(0), crater(6)],
	caldera: [caldera(-6), caldera(8)],
	lavaLake: [lavaLake(0), lavaLake(8)],
}
