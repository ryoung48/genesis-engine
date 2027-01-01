import * as THREE from "three"
import { HASH } from "@/model/shared/random/hash"
import { uiParchment } from "@/ui/components/tokens"
import type { HouseGlyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import type { HouseKind } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import { PEN } from "@/ui/genesis/renderer/terrain-icon-overlay/pen"

const style = uiParchment.sprawl
const UNITS = 100
const PEN_SEED = 31
/** Where the drawings meet the ground, as a share of their height from the top. */
const FOOT = 0.91

const GLYPHS: Record<HouseKind, HouseGlyph> = {
	gable: {
		walls: "M18 88L18 58L36 40L54 58L54 88Z M54 88L54 58L86 58L86 88Z",
		roof: "M18 58L36 40L70 40L86 58L54 58L36 40Z",
		details: "M32 88L32 72L42 72L42 88M64 68L76 68",
	},
	gableLeft: {
		walls: "M46 88L46 58L64 40L82 58L82 88Z M14 88L14 58L46 58L46 88Z",
		roof: "M82 58L64 40L30 40L14 58L46 58L64 40Z",
		details: "M58 88L58 72L68 72L68 88M24 68L36 68",
	},
	long: {
		walls: "M10 88L10 64L90 64L90 88Z",
		roof: "M10 64L24 46L76 46L90 64Z",
		details: "M28 74L28 88M48 72L58 72M72 72L80 72",
	},
	tall: {
		walls: "M30 90L30 48L50 28L70 48L70 90Z",
		roof: "M30 48L50 28L70 48L64 48L50 36L36 48Z",
		details: "M45 90L45 74L55 74L55 90M45 56L55 56",
	},
	church: {
		walls: "M14 90L14 40L28 40L28 90Z M28 90L28 66L88 66L88 90Z",
		roof: "M14 40L21 8L28 40Z M28 66L38 48L78 48L88 66Z",
		details: "M21 8L21 1M17 4L25 4M21 50L21 60M46 76L46 84M64 76L64 84",
	},
	keep: {
		walls:
			"M8 90L8 38L28 38L28 90Z M72 90L72 38L92 38L92 90Z M28 90L28 54L72 54L72 90Z",
		roof: "M6 38L18 10L30 38Z M70 38L82 10L94 38Z M28 54L50 34L72 54Z",
		details:
			"M42 90L42 74Q50 64 58 74L58 90M18 50L18 60M82 50L82 60M50 34L50 20L62 23L50 27",
	},
	turret: {
		walls:
			"M32 92L32 44L27 38L27 22L37 22L37 29L45 29L45 22L55 22L55 29L63 29L63 22L73 22L73 38L68 44L68 92Z",
		roof: "M56 44L68 44L68 92L56 92Z",
		details: "M27 38L73 38M44 56L44 68",
	},
	spire: {
		walls: "M33 92L33 46L67 46L67 92Z",
		roof: "M26 47L50 8L74 47Z",
		details: "M50 8L50 1L60 4L50 7M45 60L45 72M59 48L59 90M63 48L63 90",
	},
	gate: {
		walls:
			"M26 92L26 48L74 48L74 92Z M8 92L8 34L32 34L32 92Z M68 92L68 34L92 34L92 92Z",
		roof: "M4 35L20 10L36 35Z M64 35L80 10L96 35Z",
		details:
			"M40 92L40 74Q50 58 60 74L60 92M45 68L45 92M50 65L50 92M55 68L55 92M20 48L20 58M80 48L80 58M32 54L68 54",
	},
	boat: {
		walls: "M16 74L84 74L74 92L26 92Z",
		roof: "M47 18Q78 38 74 66L47 66Z",
		details: "M47 10L47 74M42 26Q24 44 26 66L42 66Z",
	},
	field: {
		walls: "",
		roof: "",
		details:
			"M8 84L30 56M17 86L39 57M26 88L48 58M35 90L57 59M44 91L66 60M53 92L75 61M62 93L84 62M71 94L92 64",
	},
}
const KINDS = Object.keys(GLYPHS) as HouseKind[]

/** The drawings of the houses, side by side in the order of `kinds`. */
function atlas(): THREE.CanvasTexture {
	const size = style.tilePx
	const canvas = document.createElement("canvas")
	canvas.width = size * KINDS.length
	canvas.height = size
	const context = canvas.getContext("2d")!
	context.lineCap = "round"
	context.lineJoin = "round"
	context.strokeStyle = style.ink
	KINDS.forEach((kind, tile) => {
		let salt = 0
		const roll = () =>
			HASH.unit({ seed: PEN_SEED, channel: tile, salt: salt++ })
		const pen = { context, roll, width: 6, shake: 0.4 }
		const { walls, roof, details } = GLYPHS[kind]
		context.save()
		context.translate(tile * size, 0)
		context.scale(size / UNITS, size / UNITS)
		for (const [path, fill] of [
			[walls, style.paper],
			[roof, style.roof],
		]) {
			context.fillStyle = fill
			context.fill(new Path2D(path))
			PEN.stroke({ ...pen, path })
		}
		PEN.stroke({ ...pen, width: 4, path: details })
		context.restore()
	})
	const texture = new THREE.CanvasTexture(canvas)
	texture.colorSpace = THREE.SRGBColorSpace
	return texture
}

export const HOUSE_GLYPHS = { atlas, kinds: KINDS, foot: FOOT }
