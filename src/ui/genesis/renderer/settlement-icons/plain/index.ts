import { uiSettlementMarkers } from "@/ui/components/tokens"
import type {
	DrawIconParams,
	LocationMark,
	SettlementIconPart,
} from "@/ui/genesis/renderer/settlement-icons/types"
import type { LocationIconKind } from "@/ui/genesis/shared/location-display/types"

const UNITS = 100

const disc = (radius: number): SettlementIconPart["path"] =>
	`M${50 - radius} 50 a${radius} ${radius} 0 1 1 ${2 * radius} 0 a${radius} ${radius} 0 1 1 ${-2 * radius} 0 Z`
const DIAMOND = "M50 7 L93 50 L50 93 L7 50 Z"
// A lone tower, a walled court, and a court with a keep above it.
const KEEPS = {
	1: "M29 20 L42 20 L42 32 L58 32 L58 20 L71 20 L71 82 L29 82 Z",
	2: "M17 24 L34 24 L34 36 L42 36 L42 24 L58 24 L58 36 L66 36 L66 24 L83 24 L83 80 L17 80 Z",
	3: "M8 42 L22 42 L22 52 L33 52 L33 10 L44 10 L44 20 L56 20 L56 10 L67 10 L67 52 L78 52 L78 42 L92 42 L92 86 L8 86 Z",
}
const GATE = "M40 54 L60 54 L60 81 L40 81 Z"
const TENT = "M50 8 L91 79 L9 79 Z"

const shape = (
	path: string,
	fill: SettlementIconPart["fill"],
): SettlementIconPart => ({
	path,
	round: null,
	fill,
	outlined: fill !== "dark",
})
const round = (
	radius: number,
	fill: SettlementIconPart["fill"],
): SettlementIconPart => ({
	...shape(disc(radius), fill),
	round: radius,
})
const light = (path: string) => shape(path, "light")
const dark = (path: string) => shape(path, "dark")

// Few, bold shapes: most markers are under a dozen pixels wide.
const ICONS: Record<LocationIconKind, SettlementIconPart[]> = {
	town: [round(42, "light")],
	capital: [round(42, "light"), round(16, "dark")],
	keep: [light(KEEPS[1])],
	castle: [light(KEEPS[2])],
	citadel: [light(KEEPS[3])],
	outpost: [light(KEEPS[1]), dark(GATE)],
	fort: [light(KEEPS[2]), dark(GATE)],
	fortress: [light(KEEPS[3]), dark(GATE)],
	tribal_camp: [light(TENT)],
	tribal_stronghold: [light(TENT), dark("M50 38 L68 69 L32 69 Z")],
	temple: [light(DIAMOND)],
	monastery: [light(DIAMOND), dark("M50 34 L66 50 L50 66 L34 50 Z")],
	shrine: [light(DIAMOND), dark("M24 45 L76 45 L76 55 L24 55 Z")],
	small_town: [round(42, "light")],
	village: [round(42, "muted")],
	hamlet: [round(42, "muted")],
	wild: [round(42, "clear")],
}

const WALLS: SettlementIconPart = { ...round(31, "clear"), outlined: true }
const SACRED = "M50 24 L76 50 L50 76 L24 50 Z"

// Back to front. A castle's own shape already shows its walls.
function parts({ kind, walled, sacred }: LocationMark): SettlementIconPart[] {
	const ringed = walled && (kind === "town" || kind === "capital")
	return [
		...ICONS[kind],
		...(sacred ? [dark(SACRED)] : []),
		...(ringed ? [WALLS] : []),
	]
}

function draw({ context, icon }: DrawIconParams): void {
	const { colors, lineWidth, wallWidth } = uiSettlementMarkers
	const { width } = context.canvas
	context.scale(width / UNITS, width / UNITS)
	context.lineJoin = "round"
	context.strokeStyle = colors.dark
	for (const part of parts(icon)) {
		const path = new Path2D(part.path)
		context.fillStyle = colors[part.fill]
		context.fill(path)
		context.lineWidth = part === WALLS ? wallWidth : lineWidth
		if (part.outlined) context.stroke(path)
	}
}

export const PLAIN_ICONS = { draw, parts }
