import type {
	OvalShape,
	RowsShape,
	TreeShape,
} from "@/ui/genesis/renderer/settlement-sprawl/glyphs/wonders/pens/types"

const oval = ({ cx, cy, rx, ry }: OvalShape): string =>
	`M${cx - rx} ${cy}A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}A${rx} ${ry} 0 0 1 ${cx - rx} ${cy}Z`

const tree = ({ x, y, r }: TreeShape): string =>
	`M${x - r} ${y}Q${x - 1.3 * r} ${y - 1.1 * r} ${x - 0.4 * r} ${y - 1.4 * r}Q${x + 0.2 * r} ${y - 2.1 * r} ${x + 0.7 * r} ${y - 1.3 * r}Q${x + 1.4 * r} ${y - 0.9 * r} ${x + r} ${y}Z`

/** Level strokes one below another, as for steps. */
function rows({ from, to, by, x, w }: RowsShape): string {
	let path = ""
	for (let y = from; y <= to; y += by) path += `M${x} ${y}L${x + w} ${y}`
	return path
}

export const WONDER_PENS = { oval, tree, rows }
