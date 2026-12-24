import * as THREE from "three"
import { HASH } from "@/model/shared/random/hash"
import { uiTerrainIcons as style } from "@/ui/components/tokens"
import type {
	ConiferParams,
	CrownParams,
	DrawGlyphParams,
	Glyph,
	GlyphPart,
	PalmParams,
	PeakParams,
	SnowPeakParams,
} from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/types"
import { PEN } from "@/ui/genesis/renderer/terrain-icon-overlay/pen"
import { TERRAIN_ICONS } from "@/ui/genesis/shared/terrain-icons"
import type { TerrainIconKind } from "@/ui/genesis/shared/terrain-icons/types"

const UNITS = 100
/** Marks the inside of a drawing, which hides icons behind it without showing. */
const SILHOUETTE_ALPHA = 0.15
const PEN_SEED = 7
const VARIANTS = 6
const COLUMNS = 12
const outlined = (path: string): GlyphPart => ({
	path,
	solid: true,
	inked: true,
	hatchFrom: null,
})
const shaded = (path: string): GlyphPart => ({
	...outlined(path),
	hatchFrom: 0.6,
})
const line = (path: string): GlyphPart => ({ ...outlined(path), solid: false })
const silhouette = (path: string): GlyphPart => ({
	...outlined(path),
	inked: false,
})
const hatching = (path: string): GlyphPart => ({
	path,
	solid: false,
	inked: false,
	hatchFrom: 0,
})

function peak({ ridge, face, creases }: PeakParams): Glyph {
	return [silhouette(`${ridge}Z`), hatching(face), line(ridge), line(creases)]
}

function snowPeak({
	peak: { ridge, face, creases },
	cap,
}: SnowPeakParams): Glyph {
	return [
		silhouette(`${ridge}Z`),
		hatching(face),
		line(cap),
		line(ridge),
		line(creases),
	]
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

const TWIN_PEAK: PeakParams = {
	ridge:
		"M1 75Q12 72 20 62L30 48L37 56L45 58L54 46L60 43L68 33L75 46L82 55Q90 69 99 73",
	face: "M68 33L75 46L82 55L93 71L64 77L69 66L61 56L69 45ZM30 48L37 56L45 58L52 66L42 75L36 66L39 58Z",
	creases: "M68 33L69 45L61 56L69 66L64 77M30 48L39 58L36 66L42 75M54 46L52 56",
}

const HIGH_PEAK: PeakParams = {
	ridge:
		"M1 76Q12 74 20 66L27 64L35 55L41 53L49 42L54 39L61 28L67 38L74 46L80 58Q88 70 97 74",
	face: "M61 28L67 38L74 46L80 58L91 72L58 78L62 66L55 56L62 44Z",
	creases: "M61 28L62 44L55 56L62 66L58 78M35 55L40 64L36 72M49 42L47 53",
}

const LOW_PEAK: PeakParams = {
	ridge: "M2 76Q18 72 30 62L40 58L52 45L58 42L66 52L74 58Q86 71 98 75",
	face: "M58 42L66 52L74 58L88 73L54 77L59 67L53 58L59 52Z",
	creases: "M58 42L59 52L53 58L59 67L54 77M40 58L44 67",
}

const GLYPHS: Record<TerrainIconKind, readonly Glyph[]> = {
	mountain: [peak(HIGH_PEAK), peak(TWIN_PEAK), peak(LOW_PEAK)],
	snowPeak: [
		snowPeak({
			peak: HIGH_PEAK,
			cap: "M43 50L48 48L52 53L56 46L60 52L65 45L69 48L74 46",
		}),
		snowPeak({
			peak: TWIN_PEAK,
			cap: "M52 48L57 52L61 47L66 53L70 47L75 46M25 55L30 58L34 54L37 56",
		}),
	],
	hill: [
		[
			line("M4 64Q24 36 52 58M40 50Q64 34 97 62M26 76Q46 60 74 76"),
			line("M40 47L46 56M76 46L84 56"),
		],
		[
			line("M10 72Q34 44 66 66M50 56Q70 42 94 66"),
			line("M48 53L56 62M78 51L85 60"),
		],
		[line("M4 70Q28 48 54 68M34 54Q58 38 84 56M54 72Q74 56 98 72")],
	],
	dune: [
		[
			hatching("M42 38Q54 54 62 54L74 68L40 66Q32 52 42 38Z"),
			line("M1 62Q22 60 34 44Q41 34 48 42Q58 56 66 52Q74 42 82 50Q90 58 99 60"),
			line("M42 38Q32 52 42 66M74 47Q70 54 78 62"),
		],
		[
			hatching("M50 40Q62 54 78 60L66 72Q48 66 50 40Z"),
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

const ATLAS_ROWS = Math.ceil((TERRAIN_ICONS.kinds.length * VARIANTS) / COLUMNS)

function draw({
	context,
	glyph,
	kind,
	variant,
	column,
	row,
}: DrawGlyphParams): void {
	const scale = style.tilePx / (UNITS + 2 * style.tileMargin)
	context.setTransform(
		scale,
		0,
		0,
		scale,
		column * style.tilePx + style.tileMargin * scale,
		row * style.tilePx + style.tileMargin * scale,
	)
	context.lineJoin = "round"
	context.lineCap = "round"
	const ink = TERRAIN_ICONS.reliefKinds.has(kind) ? style.relief : style.plant
	context.strokeStyle = ink.color
	const width = (ink.widthPx * UNITS) / style.sizePx[kind]
	const channel = TERRAIN_ICONS.kinds.indexOf(kind) * VARIANTS + variant
	let salt = 0
	const roll = () => HASH.unit({ seed: PEN_SEED, channel, salt: salt++ })
	for (const { path, solid, inked, hatchFrom } of glyph) {
		const pen = { context, roll, width, path }
		if (solid) {
			context.fillStyle = context.strokeStyle
			context.globalAlpha = SILHOUETTE_ALPHA
			PEN.fill(pen)
			context.globalAlpha = 1
		}
		if (hatchFrom !== null) PEN.hatch({ ...pen, from: hatchFrom })
		if (inked) PEN.stroke(pen)
	}
}

function atlas(): THREE.CanvasTexture {
	const canvas = document.createElement("canvas")
	canvas.width = COLUMNS * style.tilePx
	canvas.height = ATLAS_ROWS * style.tilePx
	const context = canvas.getContext("2d")
	if (context)
		TERRAIN_ICONS.kinds.forEach((kind, index) => {
			for (let variant = 0; variant < VARIANTS; variant++) {
				const [column, row] = tile({ kind: index, variant })
				const glyph = GLYPHS[kind][variant % GLYPHS[kind].length]
				draw({ context, glyph, kind, variant, column, row })
			}
		})
	const texture = new THREE.CanvasTexture(canvas)
	texture.colorSpace = THREE.SRGBColorSpace
	texture.flipY = false
	return texture
}

function tile({
	kind,
	variant,
}: {
	kind: number
	variant: number
}): [number, number] {
	const index = kind * VARIANTS + variant
	return [index % COLUMNS, Math.floor(index / COLUMNS)]
}

export const TERRAIN_GLYPHS = {
	silhouetteAlpha: SILHOUETTE_ALPHA,
	variants: VARIANTS,
	columns: COLUMNS,
	rows: ATLAS_ROWS,
	tile,
	atlas,
}
