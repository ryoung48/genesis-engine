import type {
	SettlementIconPart,
	SiteDrawings,
} from "@/ui/genesis/renderer/settlement-icons/types"
import type { Shading } from "@/ui/genesis/renderer/terrain-icon-overlay/pen/types"

// Light comes from the left, as on the settlements.
const SIDE: Shading = {
	tone: 0.55,
	from: [1, 0.5],
	to: [0.2, 0.5],
	lines: null,
}

const body = (path: string): SettlementIconPart => ({
	path,
	fill: "paper",
	shading: SIDE,
})
const roof = (path: string): SettlementIconPart => ({
	path,
	fill: "roof",
	shading: null,
})
const door = (path: string): SettlementIconPart => ({
	path,
	fill: "door",
	shading: null,
})

// Drawn back to front.
const drawings: SiteDrawings = {
	keep: [
		body(
			"M34 80 L34 34 L42 34 L42 41 L46 41 L46 34 L54 34 L54 41 L58 41 L58 34 L66 34 L66 80 Z",
		),
		roof("M50 34 L50 11 L68 17 L50 23 Z"),
		door("M43 80 L43 70 Q50 61 57 70 L57 80 Z"),
	],
	castle: [
		body(
			"M36 66 L36 28 L42 28 L42 34 L47 34 L47 28 L53 28 L53 34 L58 34 L58 28 L64 28 L64 66 Z",
		),
		roof("M50 28 L50 8 L67 13 L50 19 Z"),
		body(
			"M16 80 L16 57 L24 57 L24 63 L32 63 L32 57 L42 57 L42 63 L58 63 L58 57 L68 57 L68 63 L76 63 L76 57 L84 57 L84 80 Z",
		),
		door("M43 80 L43 72 Q50 63 57 72 L57 80 Z"),
	],
	citadel: [
		body(
			"M37 62 L37 26 L43 26 L43 32 L47 32 L47 26 L53 26 L53 32 L57 32 L57 26 L63 26 L63 62 Z",
		),
		roof("M50 26 L50 6 L67 11 L50 17 Z"),
		body(
			"M24 82 L24 58 L32 58 L32 64 L41 64 L41 58 L59 58 L59 64 L68 64 L68 58 L76 58 L76 82 Z",
		),
		door("M42 82 L42 73 Q50 63 58 73 L58 82 Z"),
		body("M10 82 L10 42 L16 42 L16 48 L22 48 L22 42 L29 42 L29 82 Z"),
		body("M71 82 L71 42 L78 42 L78 48 L84 48 L84 42 L90 42 L90 82 Z"),
	],
	outpost: [
		roof("M50 52 L50 20 L70 26 L50 34 Z"),
		body("M18 76 L31 52 L69 52 L82 76 Z"),
		door("M43 76 L45 63 L55 63 L57 76 Z"),
	],
	fort: [
		body("M36 54 L36 38 L64 38 L64 54 Z"),
		roof("M50 38 L50 11 L69 17 L50 24 Z"),
		body("M10 76 L25 52 L75 52 L90 76 Z"),
		door("M42 76 L44 62 L56 62 L58 76 Z"),
	],
	fortress: [
		body("M36 44 L36 28 L64 28 L64 44 Z"),
		roof("M50 28 L50 6 L68 12 L50 18 Z"),
		body("M22 60 L32 42 L68 42 L78 60 Z"),
		body("M8 82 L21 58 L79 58 L92 82 Z"),
		door("M42 82 L44 68 L56 68 L58 82 Z"),
	],
	// Tents around a taller one.
	tribal_camp: [
		roof("M44 66 L64 22 L84 66 Z"),
		body("M12 80 L34 38 L56 80 Z"),
		door("M27 80 L34 62 L41 80 Z"),
	],
	tribal_stronghold: [
		roof("M24 62 L34 26 L66 26 L76 62 Z"),
		body(
			"M13 81 L13 61 L19 51 L25 61 L31 51 L37 61 L43 51 L50 61 L57 51 L63 61 L69 51 L75 61 L81 51 L87 61 L87 81 Z",
		),
	],
	temple: [
		body("M20 36 L80 36 L80 74 L20 74 Z"),
		roof("M27 42 L35 42 L35 74 L27 74 Z"),
		roof("M46 42 L54 42 L54 74 L46 74 Z"),
		roof("M65 42 L73 42 L73 74 L65 74 Z"),
		roof("M13 37 L50 11 L87 37 Z"),
		body("M13 73 L87 73 L87 82 L13 82 Z"),
	],
	monastery: [
		body("M32 64 L32 44 L68 44 L68 64 Z"),
		roof("M30 45 Q30 24 50 9 Q70 24 70 45 Z"),
		body("M13 81 L13 61 L87 61 L87 81 Z"),
		door("M43 81 L43 73 Q50 64 57 73 L57 81 Z"),
	],
	shrine: [
		body("M26 82 L26 38 L38 38 L38 82 Z"),
		body("M62 82 L62 38 L74 38 L74 82 Z"),
		roof("M12 26 L88 26 L82 40 L18 40 Z"),
	],
	village: [
		body("M26 80 L26 50 L74 50 L74 80 Z"),
		roof("M12 53 L50 14 L88 53 Z"),
	],
	hamlet: [
		body("M30 80 L30 62 L70 62 L70 80 Z"),
		roof("M18 65 L50 34 L82 65 Z"),
	],
	// Piled stones, which suit any ground.
	wild: [
		body("M36 46 Q38 26 50 25 Q63 27 64 46 Z"),
		body("M16 78 Q16 48 34 46 Q52 48 52 78 Z"),
		body("M48 78 Q48 50 66 48 Q84 50 84 78 Z"),
	],
}

// A sun disc on a pole, over the roofs.
const sacred = [
	body("M70 56 L70 26 L74 26 L74 56 Z"),
	body("M63 19 A9 9 0 1 1 81 19 A9 9 0 1 1 63 19 Z"),
]

export const SITE_ICONS = { drawings, sacred }
