import { uiSettlementMarkers } from "@/ui/components/tokens"
import type {
	DrawIconParams,
	PlainIconPart,
} from "@/ui/genesis/renderer/settlement-icons/types"
import type { LocationIconKind } from "@/ui/genesis/shared/location-display/types"

const UNITS = 100

const DISC = "M8 50 A42 42 0 1 1 92 50 A42 42 0 1 1 8 50 Z"
const DIAMOND = "M50 7 L93 50 L50 93 L7 50 Z"
// A lone tower, a walled court, and a court with a keep above it.
const KEEPS = {
	1: "M29 20 L42 20 L42 32 L58 32 L58 20 L71 20 L71 82 L29 82 Z",
	2: "M17 24 L34 24 L34 36 L42 36 L42 24 L58 24 L58 36 L66 36 L66 24 L83 24 L83 80 L17 80 Z",
	3: "M8 42 L22 42 L22 52 L33 52 L33 10 L44 10 L44 20 L56 20 L56 10 L67 10 L67 52 L78 52 L78 42 L92 42 L92 86 L8 86 Z",
}
const GATE = "M40 54 L60 54 L60 81 L40 81 Z"
const TENT = "M50 8 L91 79 L9 79 Z"

const light = (path: string): PlainIconPart => ({
	path,
	fill: "light",
	outlined: true,
})
const dark = (path: string): PlainIconPart => ({
	path,
	fill: "dark",
	outlined: false,
})

// Few, bold shapes: most markers are under a dozen pixels wide.
const ICONS: Record<LocationIconKind, PlainIconPart[]> = {
	town: [light(DISC)],
	capital: [
		light(DISC),
		dark("M34 50 A16 16 0 1 1 66 50 A16 16 0 1 1 34 50 Z"),
	],
	castle_1: [light(KEEPS[1])],
	castle_2: [light(KEEPS[2])],
	castle_3: [light(KEEPS[3])],
	fort_1: [light(KEEPS[1]), dark(GATE)],
	fort_2: [light(KEEPS[2]), dark(GATE)],
	fort_3: [light(KEEPS[3]), dark(GATE)],
	tribal_camp: [light(TENT)],
	tribal_stronghold: [light(TENT), dark("M50 38 L68 69 L32 69 Z")],
	temple: [light(DIAMOND)],
	monastery: [light(DIAMOND), dark("M50 34 L66 50 L50 66 L34 50 Z")],
	shrine: [light(DIAMOND), dark("M24 45 L76 45 L76 55 L24 55 Z")],
	small_town: [light(DISC)],
	village: [{ path: DISC, fill: "muted", outlined: true }],
	hamlet: [{ path: DISC, fill: "muted", outlined: true }],
	wild: [{ path: DISC, fill: "clear", outlined: true }],
}

const WALLS = "M19 50 A31 31 0 1 1 81 50 A31 31 0 1 1 19 50 Z"
const SACRED = "M50 24 L76 50 L50 76 L24 50 Z"

function draw({ context, icon }: DrawIconParams): void {
	const { colors, lineWidth, wallWidth } = uiSettlementMarkers
	const { width } = context.canvas
	context.scale(width / UNITS, width / UNITS)
	context.lineJoin = "round"
	context.strokeStyle = colors.dark
	const parts = [...ICONS[icon.kind], ...(icon.sacred ? [dark(SACRED)] : [])]
	for (const { path, fill, outlined } of parts) {
		const shape = new Path2D(path)
		context.fillStyle = colors[fill]
		context.fill(shape)
		context.lineWidth = lineWidth
		if (outlined) context.stroke(shape)
	}
	if (icon.walled) {
		context.lineWidth = wallWidth
		context.stroke(new Path2D(WALLS))
	}
}

export const PLAIN_ICONS = { draw }
