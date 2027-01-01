import type { RowsShape } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/wonders/pens/types"

/** Level strokes one below another, as for steps. */
function rows({ from, to, by, x, w }: RowsShape): string {
	let path = ""
	for (let y = from; y <= to; y += by) path += `M${x} ${y}L${x + w} ${y}`
	return path
}

export const WONDER_PENS = { rows }
