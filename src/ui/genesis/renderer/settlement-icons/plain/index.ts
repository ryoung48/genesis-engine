import { uiSettlementMarkers } from "@/ui/components/tokens"
import type {
	DrawIconParams,
	PlainIconPart,
} from "@/ui/genesis/renderer/settlement-icons/types"
import type { LocationIconKind } from "@/ui/genesis/shared/location-display/types"

const UNITS = 100

const DISC = "M8 50 A42 42 0 1 1 92 50 A42 42 0 1 1 8 50 Z"
const DIAMOND = "M50 7 L93 50 L50 93 L7 50 Z"
const TOWER =
	"M19 22 L35 22 L35 33 L42 33 L42 22 L58 22 L58 33 L65 33 L65 22 L81 22 L81 80 L19 80 Z"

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
	castle: [light(TOWER)],
	fort: [light(TOWER), dark("M38 48 L62 48 L62 80 L38 80 Z")],
	hold: [light("M50 8 L91 79 L9 79 Z")],
	temple: [light(DIAMOND)],
	monastery: [light(DIAMOND), dark("M50 34 L66 50 L50 66 L34 50 Z")],
	shrine: [light(DIAMOND), dark("M24 45 L76 45 L76 55 L24 55 Z")],
	small_town: [light(DISC)],
	village: [{ path: DISC, fill: "muted", outlined: true }],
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
