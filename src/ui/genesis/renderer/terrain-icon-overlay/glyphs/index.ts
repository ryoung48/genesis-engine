import * as THREE from "three"
import { HASH } from "@/model/shared/random/hash"
import { uiTerrainIcons as style } from "@/ui/components/tokens"
import type {
	ClumpParams,
	ConiferParams,
	CrownParams,
	DrawGlyphParams,
	DrawTileParams,
	Glyph,
	GlyphPart,
	PalmParams,
	PeakParams,
	SnowPeakParams,
	TileParams,
} from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/types"
import { PEN } from "@/ui/genesis/renderer/terrain-icon-overlay/pen"
import type {
	PenPoint,
	Shading,
} from "@/ui/genesis/renderer/terrain-icon-overlay/pen/types"
import { TERRAIN_ICONS } from "@/ui/genesis/shared/terrain-icons"
import type {
	PlantGroup,
	TerrainIconKind,
} from "@/ui/genesis/shared/terrain-icons/types"

const UNITS = 100
/** Marks the inside of a drawing, which hides icons behind it without showing. */
const SILHOUETTE_ALPHA = 0.15
const PEN_SEED = 7
/** Closest two plants in a clump stand, and how far it spreads, in plant widths. */
const CLUMP_SPACING = 0.66
const CLUMP_REACH = 1.45
const GROUPS = TERRAIN_ICONS.groups
const COLUMNS = 16
/** Columns of the atlas that hold one plant, a few, and a whole grove. Relief uses every column. */
const GROUP_COLUMNS: Record<PlantGroup, readonly [number, number]> = {
	single: [0, 2],
	few: [2, 7],
	grove: [7, COLUMNS],
}
const GROUP_PLANTS: Record<PlantGroup, readonly [number, number]> = {
	single: [1, 1],
	few: [2, 4],
	grove: [4, 10],
}
const CLIFF: Shading = {
	tone: 0.6,
	from: [0.5, 0],
	to: [0.45, 1.05],
	lines: { slope: 0.42, gap: 1.7 },
}
const SLIP_FACE: Shading = {
	tone: 0.3,
	from: [0.4, 0],
	to: [0.6, 1],
	lines: { slope: 0.7, gap: 2.2 },
}
const CROWN: Shading = {
	tone: 0.55,
	from: [0.9, 1],
	to: [0.45, 0.35],
	lines: null,
}

const outlined = (path: string): GlyphPart => ({
	path,
	solid: true,
	inked: true,
	shading: null,
})
const shaded = (path: string): GlyphPart => ({
	...outlined(path),
	shading: CROWN,
})
const line = (path: string): GlyphPart => ({ ...outlined(path), solid: false })
const silhouette = (path: string): GlyphPart => ({
	...outlined(path),
	inked: false,
})
const shadow = (path: string, shading: Shading): GlyphPart => ({
	path,
	solid: false,
	inked: false,
	shading,
})

function peak({ ridge, face }: PeakParams): Glyph {
	return [silhouette(`${ridge}Z`), shadow(face, CLIFF), line(ridge)]
}

function snowPeak({ ridge, face, cap }: SnowPeakParams): Glyph {
	return [silhouette(`${ridge}Z`), shadow(face, CLIFF), line(cap), line(ridge)]
}

function crown({ x, y, rx, ry, bumps }: CrownParams): string {
	const point = (k: number) => {
		const angle = (2 * Math.PI * k) / bumps - Math.PI / 2
		return [x + Math.cos(angle) * rx, y + Math.sin(angle) * ry]
	}
	const chord = Math.hypot(point(1)[0] - point(0)[0], point(1)[1] - point(0)[1])
	const arcs = Array.from({ length: bumps }, (_, k) => {
		const [px, py] = point(k + 1)
		return `A${chord * 0.58} ${chord * 0.58} 0 0 1 ${px} ${py}`
	})
	return `M${point(0).join(" ")}${arcs.join("")}Z`
}

function conifer({
	top,
	bottom,
	halfWidth,
	tiers,
	droop,
}: ConiferParams): string {
	const step = (bottom - top) / tiers
	const right: string[] = []
	const left: string[] = []
	for (let tier = 1; tier <= tiers; tier++) {
		const y = top + step * tier
		const wide = halfWidth * (0.1 + (0.9 * tier) / tiers)
		const inner = tier === tiers ? 0 : wide * 0.6
		right.push(`L${50 + wide} ${y + droop}L${50 + inner} ${y}`)
		left.unshift(`L${50 - inner} ${y}L${50 - wide} ${y + droop}`)
	}
	return `M50 ${top}${right.join("")}${left.join("")}Z`
}

function palm({ lean, height }: PalmParams): Glyph {
	const x = 50 + lean
	const y = 94 - height
	const frond = (dx: number, dy: number, lift: number) =>
		`M${x} ${y}Q${x + dx * 0.55} ${y - lift} ${x + dx} ${y + dy}`
	return [
		line(`M50 94Q${50 + lean * 0.2} ${94 - height * 0.5} ${x} ${y}`),
		line(
			[
				frond(-38, 22, 14),
				frond(38, 22, 14),
				frond(-36, 0, 20),
				frond(36, 0, 20),
				frond(-20, -20, 18),
				frond(20, -20, 18),
				frond(-20, 32, -2),
				frond(20, 32, -2),
			].join(""),
		),
		line("M34 94H68"),
	]
}

const trunk = (top: number): GlyphPart =>
	line(`M46 94V${top}M54 94V${top}M28 95H76`)

const HIGH_PEAK: PeakParams = {
	ridge:
		"M2 76Q10 74 17 67L25 64L32 57L40 56L47 45L52 42L58 30Q64 36 68 44L76 53Q85 66 98 72",
	face: "M58 30Q64 36 68 44L76 53L88 67L78 76L44 74L50 62L54 48Z",
}

const SHOULDER_PEAK: PeakParams = {
	ridge:
		"M1 77Q8 75 15 68L24 60L31 54L38 58L46 55L54 45L62 36Q67 42 71 50L80 59Q88 69 99 74",
	face: "M62 36Q67 42 71 50L80 59L90 69L80 78L50 76L55 65L59 52Z",
}

const LOW_PEAK: PeakParams = {
	ridge: "M2 76Q16 73 26 64L36 60L46 50L54 43Q61 48 66 56L76 63Q86 71 98 75",
	face: "M54 43Q61 48 66 56L76 63L86 72L76 79L42 77L47 66L51 55Z",
}

const LEANING_PEAK: PeakParams = {
	ridge:
		"M3 75L12 68L20 66L28 55L36 48L42 36L46 33Q53 40 57 48L66 55L74 64Q84 71 97 74",
	face: "M46 33Q53 40 57 48L66 55L78 69L68 77L34 75L39 63L43 48Z",
}

const GLYPHS: Record<TerrainIconKind, readonly Glyph[]> = {
	mountain: [
		peak(HIGH_PEAK),
		peak(LOW_PEAK),
		peak(SHOULDER_PEAK),
		peak(LEANING_PEAK),
	],
	snowPeak: [
		snowPeak({
			ridge: HIGH_PEAK.ridge,
			face: "M71 48L76 53L88 67L78 76L44 74L49 56L55 54L60 47L65 52Z",
			cap: "M42 52L47 54L51 49L55 54L60 47L65 52L71 48",
		}),
		snowPeak({
			ridge: LEANING_PEAK.ridge,
			face: "M60 50L66 55L78 69L68 77L34 75L39 63L44 53L49 47L54 52Z",
			cap: "M31 52L36 55L40 48L44 53L49 47L54 52L60 50",
		}),
	],
	hill: [
		[line("M4 64Q24 36 52 58M40 50Q64 34 97 62M26 76Q46 60 74 76")],
		[
			line("M10 72Q34 44 66 66M50 56Q70 42 94 66"),
			line("M48 53L56 62M78 51L85 60"),
		],
		[line("M4 70Q28 48 54 68M34 54Q58 38 84 56M54 72Q74 56 98 72")],
	],
	dune: [
		[
			shadow("M42 38Q54 54 62 54L74 68L40 66Q32 52 42 38Z", SLIP_FACE),
			line("M1 62Q22 60 34 44Q41 34 48 42Q58 56 66 52Q74 42 82 50Q90 58 99 60"),
			line("M42 38Q32 52 42 66M74 47Q70 54 78 62"),
		],
		[
			shadow("M50 40Q62 54 78 60L66 72Q48 66 50 40Z", SLIP_FACE),
			line("M4 64Q32 60 50 40Q64 56 96 64M50 40Q44 54 58 70"),
			line("M10 78Q34 70 50 78"),
		],
		[
			line("M2 56Q26 52 40 42Q58 54 98 50M40 42Q34 50 44 58"),
			line("M26 74Q46 70 58 62Q72 74 96 74M58 62Q54 68 62 76"),
		],
	],
	stipple: [
		[
			line(
				"M12 40l4 1M28 62l4 1M34 30l4 1M46 50l4 1M52 78l4 1M64 36l4 1M70 60l4 1M84 46l4 1M88 74l4 1M18 80l4 1",
			),
		],
		[
			line(
				"M10 60l4 1M22 46l4 1M36 54l4 1M42 74l4 1M56 34l4 1M60 60l4 1M76 72l4 1M80 40l4 1M92 56l4 1",
			),
		],
	],
	rainforest: [
		[
			line("M45 94Q49 76 46 60M55 94Q52 76 55 60M26 95H78"),
			shaded(crown({ x: 50, y: 56, rx: 36, ry: 13, bumps: 8 })),
			shaded(crown({ x: 50, y: 30, rx: 27, ry: 17, bumps: 7 })),
		],
		[
			line("M45 94Q49 76 46 56M55 94Q52 76 55 56M26 95H78"),
			shaded(crown({ x: 31, y: 52, rx: 22, ry: 15, bumps: 6 })),
			shaded(crown({ x: 69, y: 47, rx: 22, ry: 15, bumps: 6 })),
			shaded(crown({ x: 50, y: 28, rx: 23, ry: 16, bumps: 7 })),
		],
	],
	palm: [palm({ lean: 7, height: 54 }), palm({ lean: -8, height: 46 })],
	acacia: [
		[
			line("M50 94Q52 72 46 62L26 46M47 64L58 54L76 44M32 95H70"),
			shaded("M6 46Q14 24 48 24Q86 22 95 44Q70 52 50 48Q26 54 6 46Z"),
		],
		[
			line("M48 94Q46 72 54 62L74 50M53 64L34 52M30 95H68"),
			shaded("M4 54Q10 38 36 38Q60 38 62 52Q34 60 4 54Z"),
			shaded("M42 40Q50 24 70 24Q92 26 96 40Q68 48 42 40Z"),
		],
	],
	baobab: [
		[
			shaded(
				"M32 94Q38 70 34 48L20 32L38 42L44 24L50 42L62 24L62 42L82 32L66 50Q62 70 70 94Z",
			),
			outlined(crown({ x: 20, y: 27, rx: 14, ry: 9, bumps: 5 })),
			outlined(crown({ x: 80, y: 27, rx: 14, ry: 9, bumps: 5 })),
			outlined(crown({ x: 50, y: 17, rx: 20, ry: 10, bumps: 6 })),
		],
	],
	laurel: [
		[trunk(70), shaded(crown({ x: 50, y: 48, rx: 36, ry: 23, bumps: 7 }))],
		[
			trunk(70),
			shaded(crown({ x: 33, y: 54, rx: 22, ry: 17, bumps: 6 })),
			shaded(crown({ x: 63, y: 46, rx: 26, ry: 21, bumps: 7 })),
		],
	],
	oak: [
		[trunk(72), shaded(crown({ x: 50, y: 44, rx: 30, ry: 29, bumps: 7 }))],
		[trunk(72), shaded(crown({ x: 50, y: 46, rx: 27, ry: 27, bumps: 6 }))],
	],
	redwood: [
		[
			trunk(82),
			shaded(
				conifer({ top: 2, bottom: 82, halfWidth: 24, tiers: 4, droop: 3 }),
			),
		],
		[
			trunk(74),
			shaded(
				conifer({ top: 2, bottom: 74, halfWidth: 20, tiers: 4, droop: 3 }),
			),
		],
	],
	spruce: [
		[
			trunk(82),
			shaded(
				conifer({ top: 8, bottom: 82, halfWidth: 27, tiers: 3, droop: 4 }),
			),
		],
		[
			trunk(82),
			shaded(
				conifer({ top: 14, bottom: 82, halfWidth: 24, tiers: 3, droop: 4 }),
			),
		],
	],
	larch: [
		[
			line("M50 95V8M32 95H68"),
			line(
				"M50 24L38 34M50 24L62 34M50 40L32 53M50 40L68 53M50 57L26 73M50 57L74 73",
			),
		],
		[
			line("M50 95V16M32 95H68"),
			line("M50 32L36 44M50 32L64 44M50 52L29 68M50 52L71 68"),
		],
	],
	cypress: [
		[trunk(80), shaded("M50 6Q72 44 64 74Q50 88 36 74Q28 44 50 6Z")],
		[
			line("M50 94Q53 72 49 52M50 66L36 50M50 62L66 50M32 95H70"),
			shaded("M12 50Q18 28 50 26Q84 28 88 50Q50 58 12 50Z"),
		],
	],
	snag: [
		[
			line(
				"M50 94V22M50 66L28 44V30M50 54L72 36L74 22M50 38L38 24M28 44L16 40",
			),
		],
		[line("M48 94L52 26M50 70L74 52V38M51 52L30 36L28 24M74 52L86 50")],
	],
	grass: [
		[
			line(
				"M50 88Q48 62 36 48M50 88Q50 60 52 40M50 88Q54 64 68 50M42 88Q36 74 22 66M58 88Q64 74 80 68",
			),
		],
		[
			line(
				"M46 88Q42 64 28 54M46 88Q48 62 46 42M50 88Q56 66 66 46M54 88Q64 76 78 70",
			),
		],
	],
	tundra: [
		[line("M16 82Q34 58 54 82M52 86Q68 68 86 86M34 70V60M68 77V68")],
		[line("M38 82Q58 56 80 82M20 86L16 72M22 86V68M24 86L29 74")],
	],
	scrub: [
		[
			line("M50 92L42 74M50 92V70M50 92L60 74"),
			outlined(crown({ x: 50, y: 60, rx: 28, ry: 15, bumps: 6 })),
		],
		[
			line("M36 92V76M68 92V80"),
			outlined(crown({ x: 35, y: 66, rx: 20, ry: 13, bumps: 5 })),
			outlined(crown({ x: 70, y: 73, rx: 16, ry: 10, bumps: 5 })),
		],
	],
	cactus: [
		[
			outlined(
				"M42 94V62H32Q20 62 20 50V38Q25 32 30 38V50Q30 53 34 53H42V20Q50 8 58 20V60H66Q70 60 70 56V44Q75 38 80 44V58Q80 70 68 70H58V94Z",
			),
		],
		[
			outlined(
				"M42 94V72H34Q22 72 22 60V52Q27 46 32 52V60Q32 63 35 63H42V28Q50 16 58 28V94Z",
			),
		],
	],
}

const isRelief = (kind: TerrainIconKind) => TERRAIN_ICONS.reliefKinds.has(kind)

/** Grows a loose clump from one plant outward, back to front; positions are in plant widths. */
function clump({ count, roll }: ClumpParams): PenPoint[] {
	const plants: PenPoint[] = [[0, 0]]
	for (let tries = 0; tries < 200 && plants.length < count; tries++) {
		const [x, y] = plants[Math.floor(roll() * plants.length)]
		const angle = 2 * Math.PI * roll()
		const next: PenPoint = [
			x + Math.cos(angle) * (0.65 + 0.5 * roll()),
			y + Math.sin(angle) * (0.45 + 0.35 * roll()),
		]
		const clear = plants.every(
			([px, py]) =>
				Math.hypot(next[0] - px, (next[1] - py) * 1.4) >= CLUMP_SPACING,
		)
		if (clear && Math.hypot(next[0], next[1] * 1.5) <= CLUMP_REACH)
			plants.push(next)
	}
	const middle = (axis: 0 | 1) =>
		plants.reduce((sum, plant) => sum + plant[axis], 0) / plants.length
	const [x, y] = [middle(0), middle(1)]
	return plants
		.map((plant): PenPoint => [plant[0] - x, plant[1] - y])
		.sort((a, b) => a[1] - b[1])
}

function draw({ context, glyph, kind, pen }: DrawGlyphParams): void {
	const relief = isRelief(kind)
	const ink = relief ? style.relief : style.plant
	context.strokeStyle = ink.color
	context.fillStyle = ink.color
	const width = (ink.widthPx * UNITS) / style.sizePx[kind]
	for (const { path, solid, inked, shading } of glyph) {
		const params = { context, roll: pen, width, path }
		if (solid) {
			context.globalCompositeOperation = "destination-out"
			PEN.fill(params)
			context.globalCompositeOperation = "source-over"
			context.globalAlpha = SILHOUETTE_ALPHA
			PEN.fill(params)
			context.globalAlpha = 1
		}
		if (shading) PEN.shade({ ...params, shading, ink: ink.color })
		context.fillStyle = ink.color
		if (inked) PEN.stroke(params)
	}
}

function drawTile({ context, kind, row, column }: DrawTileParams): void {
	const glyphs = GLYPHS[kind]
	let salt = 0
	const roll = () =>
		HASH.unit({ seed: PEN_SEED, channel: row * COLUMNS + column, salt: salt++ })
	const place = (x: number, y: number, scale: number) =>
		context.setTransform(
			scale,
			0,
			0,
			scale,
			column * style.tilePx + x,
			row * style.tilePx + y,
		)
	context.save()
	context.setTransform(1, 0, 0, 1, 0, 0)
	context.beginPath()
	context.rect(
		column * style.tilePx,
		row * style.tilePx,
		style.tilePx,
		style.tilePx,
	)
	context.clip()
	if (isRelief(kind)) {
		const scale = style.tilePx / (UNITS + 2 * style.tileMargin)
		place(style.tileMargin * scale, style.tileMargin * scale, scale)
		draw({ context, kind, glyph: glyphs[column % glyphs.length], pen: roll })
	} else {
		const group = GROUPS.find((name) => column < GROUP_COLUMNS[name][1])
		const [fewest, most] = GROUP_PLANTS[group ?? "single"]
		const count = Math.round(fewest + (most - fewest) * roll())
		const plantPx = style.tilePx / style.groveWidth
		for (const [x, y] of clump({ count, roll })) {
			const size = plantPx * (0.85 + 0.3 * roll())
			place(
				style.tilePx * 0.5 + x * plantPx - size / 2,
				style.tilePx * 0.66 + y * plantPx - size * 0.7,
				size / UNITS,
			)
			const glyph = glyphs[Math.floor(roll() * glyphs.length)]
			draw({ context, kind, glyph, pen: roll })
		}
	}
	context.restore()
}

function atlas(): THREE.CanvasTexture {
	const canvas = document.createElement("canvas")
	canvas.width = COLUMNS * style.tilePx
	canvas.height = TERRAIN_ICONS.kinds.length * style.tilePx
	const context = canvas.getContext("2d")
	if (context) {
		context.lineJoin = "round"
		context.lineCap = "round"
		TERRAIN_ICONS.kinds.forEach((kind, row) => {
			for (let column = 0; column < COLUMNS; column++)
				drawTile({ context, kind, row, column })
		})
	}
	const texture = new THREE.CanvasTexture(canvas)
	texture.colorSpace = THREE.SRGBColorSpace
	texture.flipY = false
	return texture
}

/** Atlas column and row of one drawing; `pick` runs from 0 to 1. */
function tile({ kind, group, pick }: TileParams): [number, number] {
	const [from, to] = isRelief(TERRAIN_ICONS.kinds[kind])
		? [0, COLUMNS]
		: GROUP_COLUMNS[GROUPS[group]]
	return [from + Math.floor(pick * (to - from)), kind]
}

/** Width of a drawing's tile on screen. */
function tileWidthPx(kind: number): number {
	const name = TERRAIN_ICONS.kinds[kind]
	return style.sizePx[name] * (isRelief(name) ? 1 : style.groveWidth)
}

export const TERRAIN_GLYPHS = {
	silhouetteAlpha: SILHOUETTE_ALPHA,
	columns: COLUMNS,
	rows: TERRAIN_ICONS.kinds.length,
	tile,
	tileWidthPx,
	atlas,
}
