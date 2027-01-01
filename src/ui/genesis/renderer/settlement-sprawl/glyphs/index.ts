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

/** Ploughed strips between two slanting sides, each a little shorter or longer than the last. */
const FURROWS = Array.from({ length: 9 }, (_, k) => {
	const x = 5 + 7.4 * k
	const [low, high] = [90 - 3 * ((k * 5) % 3), 44 + 3 * ((k * 7) % 3)]
	return `M${x + (90 - low) * 0.67} ${low}L${x + (90 - high) * 0.67} ${high}`
}).join("")
const STUBBLE = Array.from({ length: 6 }, (_, k) => {
	const y = 88 - 8.4 * k
	const x = 6 + (90 - y) * 0.67
	return `M${x + 4 * ((k * 5) % 3)} ${y}L${x + 30 + 7 * (k % 2)} ${y}M${x + 38 + 7 * (k % 2)} ${y}L${x + 60 - 4 * ((k * 7) % 3)} ${y}`
}).join("")
const TREES = [0, 1].flatMap((row) =>
	[0, 1, 2].map((tree) => [18 + 24 * tree + 14 * (1 - row), 58 + 22 * row]),
)
const CROWNS = TREES.map(([x, y]) => `M${x} ${y - 9}a8 8 0 1 1 -0.1 0Z`).join(
	"",
)
const TRUNKS = TREES.map(([x, y]) => `M${x} ${y + 8}L${x} ${y + 13}`).join("")

const GLYPHS: Record<HouseKind, HouseGlyph> = {
	gable: {
		walls: "M18 90L18 58L36 38L54 58L54 90Z M54 90L54 58L86 58L86 90Z",
		roof: "M18 58L36 38L72 38L86 58L54 58L36 38Z",
		details: "M31 90L31 73L42 73L42 90M64 69L76 69",
		hatch: "M45 42L57 55M54 41L67 55M63 41L77 55M72 43L81 54",
	},
	gableLeft: {
		walls: "M46 90L46 58L64 38L82 58L82 90Z M14 90L14 58L46 58L46 90Z",
		roof: "M82 58L64 38L28 38L14 58L46 58L64 38Z",
		details: "M58 90L58 73L69 73L69 90M24 69L36 69",
		hatch: "M28 43L20 54M37 41L27 55M46 41L36 55M55 42L44 55",
	},
	long: {
		walls: "M8 90L8 64L92 64L92 90Z",
		roof: "M8 64L22 42L78 42L92 64Z",
		details: "M28 75L28 90M48 74L58 74M72 74L80 74",
		hatch:
			"M26 46L17 60M36 45L28 61M46 45L40 61M56 45L53 61M66 45L66 61M75 46L79 61",
	},
	tall: {
		walls: "M30 90L30 48L50 24L70 48L70 90Z",
		roof: "M30 48L50 24L70 48L64 48L50 33L36 48Z",
		details: "M45 90L45 74L55 74L55 90M45 54L55 54M40 64L46 64M54 64L60 64",
		hatch: "M61 78L68 72M61 85L68 79",
	},
	terrace: {
		walls:
			"M6 90L6 60L20 44L34 60L34 90Z M34 90L34 54L49 36L64 54L64 90Z M64 90L64 60L79 44L94 60L94 90Z",
		roof: "M6 60L20 44L34 60L29 60L20 50L11 60Z M34 54L49 36L64 54L59 54L49 42L39 54Z M64 60L79 44L94 60L89 60L79 50L69 60Z",
		details:
			"M17 90L17 76L24 76L24 90M45 90L45 74L53 74L53 90M45 60L53 60M76 90L76 76L83 76L83 90M17 67L23 67M76 67L82 67",
		hatch: "M58 62L63 58M58 70L63 66M58 78L63 74M89 68L93 65M89 76L93 73",
	},
	church: {
		walls: "M14 90L14 40L28 40L28 90Z M28 90L28 66L88 66L88 90Z",
		roof: "M14 40L21 8L28 40Z M28 66L38 48L78 48L88 66Z",
		details:
			"M21 8L21 1M17 4L25 4M21 50L21 60M46 76L46 84M58 76L58 84M70 76L70 84",
		hatch: "M44 51L38 63M54 51L50 63M64 51L62 63M74 51L75 63",
	},
	cathedral: {
		walls:
			"M10 90L10 34L24 34L24 90Z M36 90L36 34L50 34L50 90Z M24 90L24 52L36 52L36 90Z M50 90L50 54L94 54L94 90Z",
		roof: "M10 34L17 6L24 34Z M36 34L43 6L50 34Z M50 54L58 36L86 36L94 54Z M64 36L69 18L74 36Z",
		details:
			"M17 6L17 1M14 3L20 3M43 6L43 1M40 3L46 3M26 90L26 76Q30 68 34 76L34 90M30 57a4 4 0 1 1 -0.1 0ZM17 42L17 52M43 42L43 52M17 62L17 72M43 62L43 72M58 64L58 78M67 64L67 78M76 64L76 78M85 64L85 78M62 90L62 82M71 90L71 82M80 90L80 82",
		hatch: "M62 39L57 51M71 39L68 51M80 39L80 51M88 42L90 51",
	},
	market: {
		walls: "M10 90L10 62L90 62L90 90Z",
		roof: "M6 62L22 40L78 40L94 62Z M44 40L50 24L56 40Z",
		details:
			"M18 90L18 74Q25 65 32 74L32 90M36 90L36 74Q43 65 50 74L50 90M54 90L54 74Q61 65 68 74L68 90M72 90L72 74Q78 65 84 74L84 90M50 24L50 17",
		hatch: "M25 44L17 58M37 44L31 58M62 44L66 58M74 44L82 58",
	},
	belfry: {
		walls: "M36 90L36 32L62 32L62 90Z M10 90L10 64L36 64L36 90Z",
		roof: "M32 32L49 2L66 32Z M6 64L16 48L36 48L36 64Z",
		details:
			"M44 48L44 40Q49 34 54 40L54 48ZM36 54L62 54M49 62L49 70M44 90L44 78L54 78L54 90M18 74L18 82M27 74L27 82",
		hatch: "M54 14L50 30M59 24L57 30M57 58L57 86M19 51L14 61M28 51L24 61",
	},
	keep: {
		walls:
			"M34 74L34 24L66 24L66 74Z M6 90L6 46L24 46L24 90Z M76 90L76 46L94 46L94 90Z M24 90L24 62L30 62L30 67L37 67L37 62L44 62L44 67L56 67L56 62L63 62L63 67L70 67L70 62L76 62L76 90Z",
		roof: "M30 24L34 24L34 18L41 18L41 24L46 24L46 18L54 18L54 24L59 24L59 18L66 18L66 24L70 24L70 30L30 30Z M3 46L15 22L27 46Z M73 46L85 22L97 46Z",
		details:
			"M42 90L42 78Q50 68 58 78L58 90M15 56L15 66M85 56L85 66M50 18L50 4L63 8L50 12M43 38L43 46M57 38L57 46M50 50L50 58",
		hatch: "M61 34L61 60M64 34L64 60M19 50L19 86M89 50L89 86",
	},
	turret: {
		walls:
			"M32 92L32 44L27 38L27 22L37 22L37 29L45 29L45 22L55 22L55 29L63 29L63 22L73 22L73 38L68 44L68 92Z",
		roof: "M56 44L68 44L68 92L56 92Z",
		details: "M27 38L73 38M44 56L44 68",
		hatch: "",
	},
	spire: {
		walls: "M33 92L33 46L67 46L67 92Z",
		roof: "M26 47L50 8L74 47Z",
		details: "M50 8L50 1L60 4L50 7M45 60L45 72M59 48L59 90M63 48L63 90",
		hatch: "M58 26L54 43M65 36L62 44",
	},
	gate: {
		walls:
			"M26 92L26 48L74 48L74 92Z M8 92L8 34L32 34L32 92Z M68 92L68 34L92 34L92 92Z",
		roof: "M4 35L20 10L36 35Z M64 35L80 10L96 35Z",
		details:
			"M40 92L40 74Q50 58 60 74L60 92M45 68L45 92M50 65L50 92M55 68L55 92M20 48L20 58M80 48L80 58M32 54L68 54",
		hatch: "M25 21L23 32M30 28L29 33M85 21L83 32M90 28L89 33",
	},
	lighthouse: {
		walls: "M34 92L40 34L60 34L66 92Z M24 92L24 82L76 82L76 92Z",
		roof: "M38 20L50 8L62 20Z M40 34L40 20L60 20L60 34Z",
		details:
			"M50 8L50 2M34 34L66 34M49 46L49 54M49 62L49 70M68 18L84 12M70 26L88 26M32 18L16 12M30 26L12 26",
		hatch: "M57 40L60 78M61 52L63 78",
	},
	boat: {
		walls: "M16 74L84 74L74 92L26 92Z",
		roof: "M47 18Q78 38 74 66L47 66Z",
		details: "M47 10L47 74M42 26Q24 44 26 66L42 66Z",
		hatch: "",
	},
	windmill: {
		walls: "M36 90L41 48L59 48L64 90Z",
		roof: "M39 48Q50 30 61 48Z",
		details:
			"M50 45L22 24M50 45L78 66M50 45L72 18M50 45L28 72M46 90L46 78L54 78L54 90",
		hatch:
			"M44 48L26 34L20 26M56 42L66 24L72 20M56 42L74 56L80 64M44 48L34 66L28 72M33 31L29 38M62 32L68 36",
	},
	watermill: {
		walls: "M34 90L34 56L54 36L74 56L74 90Z",
		roof: "M30 58L54 32L78 58L72 58L54 40L36 58Z",
		details:
			"M22 60a14 14 0 1 1 -0.1 0ZM22 68a6 6 0 1 1 -0.1 0ZM22 60L22 88M8 74L36 74M12 64L32 84M32 64L12 84M50 90L50 74L60 74L60 90M50 62L58 62",
		hatch: "M67 64L72 60M67 72L72 68M67 80L72 76",
	},
	abbey: {
		walls:
			"M8 90L8 62L44 62L44 90Z M44 90L44 30L58 30L58 90Z M58 90L58 58L94 58L94 90Z",
		roof: "M8 62L16 46L44 46L44 62Z M44 30L51 6L58 30Z M58 58L58 40L86 40L94 58Z",
		details:
			"M51 6L51 1M48 3L54 3M51 38L51 48M14 90L14 76Q18 70 22 76L22 90M28 90L28 76Q32 70 36 76L36 90M66 66L66 80M76 66L76 80M86 66L86 80",
		hatch:
			"M21 49L16 59M31 49L28 59M39 49L38 59M66 43L66 55M76 43L78 55M84 44L88 55",
	},
	field: { walls: "", roof: "", details: "", hatch: FURROWS },
	fallow: { walls: "", roof: "", details: "", hatch: STUBBLE },
	orchard: { walls: "", roof: "", details: TRUNKS, hatch: CROWNS },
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
		const { walls, roof, details, hatch } = GLYPHS[kind]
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
		PEN.stroke({ ...pen, width: 2.8, path: hatch })
		context.restore()
	})
	const texture = new THREE.CanvasTexture(canvas)
	texture.colorSpace = THREE.SRGBColorSpace
	return texture
}

export const HOUSE_GLYPHS = { atlas, kinds: KINDS, foot: FOOT }
