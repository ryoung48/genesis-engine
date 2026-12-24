import * as THREE from "three"
import { uiTerrainIcons as style } from "@/ui/components/tokens"
import type {
	ConiferParams,
	CrownParams,
	DrawGlyphParams,
	Glyph,
	GlyphFill,
	GlyphPart,
	PalmParams,
} from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/types"
import { TERRAIN_ICONS } from "@/ui/genesis/shared/terrain-icons"
import type { TerrainIconKind } from "@/ui/genesis/shared/terrain-icons/types"

const UNITS = 100
const VARIANTS = 2

const filled = (path: string, fill: GlyphFill): GlyphPart => ({
	path,
	fill,
	inked: true,
})
const shade = (path: string, fill: GlyphFill): GlyphPart => ({
	path,
	fill,
	inked: false,
})
const line = (path: string): GlyphPart => ({ path, fill: null, inked: true })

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
		const wide = halfWidth * (0.35 + (0.65 * tier) / tiers)
		const inner = tier === tiers ? 0 : wide * 0.45
		right.push(`L${50 + wide} ${y + droop}L${50 + inner} ${y}`)
		left.unshift(`L${50 - inner} ${y}L${50 - wide} ${y + droop}`)
	}
	return `M50 ${top}${right.join("")}${left.join("")}Z`
}

function palm({ lean, height }: PalmParams): Glyph {
	const x = 50 + lean
	const y = 94 - height
	const frond = (dx: number, dy: number, lift: number) =>
		shade(
			`M${x} ${y}Q${x + dx * 0.5} ${y - lift} ${x + dx} ${y + dy}Q${x + dx * 0.4} ${y - lift + 26} ${x} ${y + 5}Z`,
			"palm",
		)
	return [
		filled(
			`M46 94Q${48 + lean * 0.2} ${94 - height * 0.5} ${x - 2} ${y}L${x + 3} ${y}Q${55 + lean * 0.3} ${94 - height * 0.5} 54 94Z`,
			"trunk",
		),
		frond(-40, 22, 14),
		frond(40, 22, 14),
		frond(-27, -8, 26),
		frond(27, -8, 26),
	]
}

const trunk = (top: number, half: number): GlyphPart =>
	filled(
		`M${50 - half} 94L${50 - half} ${top}H${50 + half}L${50 + half} 94Z`,
		"trunk",
	)

function mountain(peaks: string, shadow: string, ridges: string): Glyph {
	return [filled(peaks, "rock"), shade(shadow, "rockShade"), line(ridges)]
}

const GLYPHS: Record<TerrainIconKind, readonly [Glyph, Glyph]> = {
	mountain: [
		mountain(
			"M2 88L22 54L31 60L52 14L66 38L73 34L98 88Q50 82 2 88Z",
			"M52 14L66 38L73 34L98 88Q80 85 62 85L56 62L60 46Z",
			"M52 14L58 44L53 60L60 84M73 34L76 54L84 84M22 54L26 70",
		),
		mountain(
			"M4 88L30 32L42 50L50 44L62 26L97 88Q50 82 4 88Z",
			"M62 26L97 88Q82 85 70 85L62 64L66 48ZM30 32L42 50L44 84L36 84L32 58Z",
			"M30 32L33 56L37 84M62 26L65 48L61 64L70 85M50 44L52 62",
		),
	],
	snowPeak: [
		[
			...mountain(
				"M2 88L22 54L31 60L52 14L66 38L73 34L98 88Q50 82 2 88Z",
				"M52 14L66 38L73 34L98 88Q80 85 62 85L56 62L60 46Z",
				"M56 62L62 84M76 60L84 84M22 54L26 70",
			),
			filled(
				"M52 14L66 38L73 34L84 58L77 53L72 62L65 51L58 60L51 48L44 56L36 49Z",
				"snow",
			),
		],
		[
			...mountain(
				"M4 88L30 32L42 50L50 44L62 26L97 88Q50 82 4 88Z",
				"M62 26L97 88Q82 85 70 85L62 64L66 48Z",
				"M33 66L37 84M64 66L70 85",
			),
			filled(
				"M30 32L42 50L50 44L62 26L79 57L72 53L66 63L59 53L51 60L43 54L36 62L30 53L20 54Z",
				"snow",
			),
		],
	],
	hill: [
		[
			filled("M4 84Q32 28 60 80Q76 52 96 84Q50 78 4 84Z", "hill"),
			line("M38 56Q46 60 50 72M76 68Q82 70 86 78"),
		],
		[
			filled("M6 84Q22 54 40 74Q62 30 95 84Q50 78 6 84Z", "hill"),
			line("M66 55Q76 60 80 74M24 66Q29 68 32 76"),
		],
	],
	dune: [
		[
			filled("M2 84Q30 74 46 38Q62 70 98 84Q50 78 2 84Z", "sand"),
			shade("M46 38Q62 70 98 84Q72 80 56 80Q42 66 46 38Z", "sandShade"),
			line("M46 38Q40 64 56 80M12 92Q40 87 66 92"),
		],
		[
			filled("M20 72Q52 64 66 36Q78 62 98 74Q60 70 20 72Z", "sand"),
			filled("M2 88Q26 80 38 54Q52 78 82 88Q42 82 2 88Z", "sand"),
			shade("M38 54Q52 78 82 88Q62 84 46 84Q36 72 38 54Z", "sandShade"),
			line("M38 54Q36 72 46 84M66 36Q62 54 72 66"),
		],
	],
	stones: [
		[
			filled("M12 84Q14 62 34 62Q52 64 52 84Z", "rock"),
			filled("M58 88Q60 74 72 74Q86 76 88 88Z", "rock"),
		],
		[
			filled("M36 82Q40 58 60 58Q80 62 82 82Z", "rock"),
			filled("M10 90Q14 76 26 76Q38 78 40 90Z", "rock"),
		],
	],
	rainforest: [
		[
			filled("M42 94Q48 70 46 44H56Q54 70 60 94Z", "trunk"),
			filled(crown({ x: 50, y: 58, rx: 34, ry: 12, bumps: 9 }), "jungle"),
			filled(crown({ x: 50, y: 28, rx: 27, ry: 16, bumps: 8 }), "jungle"),
		],
		[
			filled("M42 94Q48 70 46 40H56Q54 70 60 94Z", "trunk"),
			filled(crown({ x: 34, y: 52, rx: 22, ry: 14, bumps: 7 }), "jungle"),
			filled(crown({ x: 68, y: 44, rx: 22, ry: 14, bumps: 7 }), "jungle"),
			filled(crown({ x: 50, y: 26, rx: 22, ry: 15, bumps: 7 }), "jungle"),
		],
	],
	palm: [palm({ lean: 8, height: 58 }), palm({ lean: -8, height: 50 })],
	acacia: [
		[
			line("M50 94Q52 72 46 62L26 46M47 64L58 54L76 44M50 94L50 74"),
			filled(
				"M6 46Q14 24 48 24Q86 22 95 44Q70 52 50 48Q26 54 6 46Z",
				"savanna",
			),
		],
		[
			line("M48 94Q46 72 54 62L74 50M53 64L34 52M48 94L49 74"),
			filled("M4 54Q10 38 36 38Q60 38 62 52Q34 60 4 54Z", "savanna"),
			filled("M42 40Q50 24 70 24Q92 26 96 40Q68 48 42 40Z", "savanna"),
		],
	],
	baobab: [
		[
			filled(
				"M32 94Q38 70 34 48L20 32L38 42L44 24L50 42L62 24L62 42L82 32L66 50Q62 70 70 94Z",
				"trunk",
			),
			filled(crown({ x: 20, y: 26, rx: 13, ry: 8, bumps: 6 }), "savanna"),
			filled(crown({ x: 80, y: 26, rx: 13, ry: 8, bumps: 6 }), "savanna"),
			filled(crown({ x: 50, y: 17, rx: 19, ry: 9, bumps: 7 }), "savanna"),
		],
		[
			filled(
				"M30 94Q36 72 35 54L22 40L40 46L50 28L58 46L78 38L65 54Q64 72 72 94Z",
				"trunk",
			),
			filled(crown({ x: 23, y: 34, rx: 15, ry: 8, bumps: 6 }), "savanna"),
			filled(crown({ x: 77, y: 32, rx: 15, ry: 8, bumps: 6 }), "savanna"),
			filled(crown({ x: 50, y: 21, rx: 16, ry: 9, bumps: 6 }), "savanna"),
		],
	],
	laurel: [
		[
			trunk(66, 5),
			filled(crown({ x: 50, y: 48, rx: 34, ry: 21, bumps: 9 }), "laurel"),
			line("M34 50Q42 42 50 48M56 40Q64 38 68 46"),
		],
		[
			trunk(66, 5),
			filled(crown({ x: 34, y: 54, rx: 21, ry: 16, bumps: 7 }), "laurel"),
			filled(crown({ x: 63, y: 46, rx: 25, ry: 20, bumps: 8 }), "laurel"),
		],
	],
	oak: [
		[
			trunk(62, 5),
			filled(crown({ x: 50, y: 40, rx: 26, ry: 26, bumps: 8 }), "leaf"),
			line("M40 44Q46 36 53 43M55 30Q60 30 62 36"),
		],
		[
			trunk(64, 5),
			filled(crown({ x: 50, y: 42, rx: 23, ry: 29, bumps: 8 }), "leaf"),
			line("M42 36Q48 30 54 36M46 54Q53 48 59 54"),
		],
	],
	redwood: [
		[
			trunk(76, 6),
			filled(
				conifer({ top: 2, bottom: 80, halfWidth: 22, tiers: 5, droop: 2 }),
				"redwood",
			),
		],
		[
			trunk(66, 6),
			filled(
				conifer({ top: 2, bottom: 70, halfWidth: 20, tiers: 4, droop: 3 }),
				"redwood",
			),
		],
	],
	spruce: [
		[
			trunk(76, 4),
			filled(
				conifer({ top: 12, bottom: 78, halfWidth: 28, tiers: 3, droop: 5 }),
				"spruce",
			),
		],
		[
			trunk(76, 4),
			filled(
				conifer({ top: 18, bottom: 78, halfWidth: 25, tiers: 3, droop: 4 }),
				"spruce",
			),
		],
	],
	larch: [
		[
			line("M50 94V10"),
			filled("M50 10L58 36H42Z", "larch"),
			filled("M50 30L66 58H34Z", "larch"),
			filled("M50 52L72 80H28Z", "larch"),
		],
		[
			line("M50 94V16"),
			filled("M50 16L60 44H40Z", "larch"),
			filled("M50 40L70 74H30Z", "larch"),
		],
	],
	cypress: [
		[
			trunk(78, 4),
			filled("M50 6Q70 44 63 74Q50 88 37 74Q30 44 50 6Z", "cypress"),
			line("M50 26Q55 50 51 70"),
		],
		[
			line("M50 94Q53 72 49 52M50 66L36 50M50 62L66 50"),
			filled("M12 50Q18 28 50 26Q84 28 88 50Q50 58 12 50Z", "cypress"),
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
		[
			filled(crown({ x: 36, y: 74, rx: 20, ry: 9, bumps: 6 }), "moss"),
			filled(crown({ x: 70, y: 80, rx: 14, ry: 6, bumps: 5 }), "moss"),
		],
		[
			filled(crown({ x: 58, y: 74, rx: 22, ry: 9, bumps: 6 }), "moss"),
			line("M20 86L16 72M22 86V68M24 86L29 74"),
		],
	],
	scrub: [
		[
			line("M50 90L42 70M50 90V66M50 90L60 70"),
			filled(crown({ x: 50, y: 60, rx: 26, ry: 13, bumps: 7 }), "scrub"),
		],
		[
			line("M36 90V74M68 90V78"),
			filled(crown({ x: 36, y: 66, rx: 18, ry: 11, bumps: 6 }), "scrub"),
			filled(crown({ x: 69, y: 73, rx: 14, ry: 8, bumps: 5 }), "scrub"),
		],
	],
	cactus: [
		[
			filled(
				"M42 94V62H32Q20 62 20 50V38Q25 32 30 38V50Q30 53 34 53H42V20Q50 8 58 20V60H66Q70 60 70 56V44Q75 38 80 44V58Q80 70 68 70H58V94Z",
				"cactus",
			),
		],
		[
			filled(
				"M42 94V72H34Q22 72 22 60V52Q27 46 32 52V60Q32 63 35 63H42V28Q50 16 58 28V94Z",
				"cactus",
			),
		],
	],
}

const rows = TERRAIN_ICONS.kinds.length
const COLUMNS = 8
const ATLAS_ROWS = Math.ceil((rows * VARIANTS) / COLUMNS)

function draw({ context, glyph, kind, column, row }: DrawGlyphParams): void {
	const scale = style.tilePx / (UNITS + 2 * style.tileMargin)
	context.setTransform(
		scale,
		0,
		0,
		scale,
		column * style.tilePx + style.tileMargin * scale,
		row * style.tilePx + style.tileMargin * scale,
	)
	context.lineWidth = (style.inkPx * UNITS) / style.sizePx[kind]
	context.lineJoin = "round"
	context.lineCap = "round"
	context.strokeStyle = style.ink
	for (const part of glyph) {
		const path = new Path2D(part.path)
		if (part.fill) {
			context.fillStyle = style.fills[part.fill]
			context.fill(path)
		}
		if (part.inked) context.stroke(path)
	}
}

function atlas(): THREE.CanvasTexture {
	const canvas = document.createElement("canvas")
	canvas.width = COLUMNS * style.tilePx
	canvas.height = ATLAS_ROWS * style.tilePx
	const context = canvas.getContext("2d")
	if (context)
		TERRAIN_ICONS.kinds.forEach((kind, index) => {
			GLYPHS[kind].forEach((glyph, variant) => {
				const [column, row] = tile({ kind: index, variant })
				draw({ context, glyph, kind, column, row })
			})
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
	variants: VARIANTS,
	columns: COLUMNS,
	rows: ATLAS_ROWS,
	tile,
	atlas,
}
