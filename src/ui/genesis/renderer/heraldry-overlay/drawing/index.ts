import { HERALDRY_AGING } from "@/ui/genesis/renderer/heraldry-overlay/aging"
import type { DrawArmsParams } from "@/ui/genesis/renderer/heraldry-overlay/drawing/types"
import { HERALDRY_NATION } from "@/ui/heraldry/nation"

const TEXTURE_WIDTH = 128
// Keeps the canvas in main memory. Reading each shield back from the graphics card is what made parchment freeze.
const contextSettings: CanvasRenderingContext2DSettings = {
	willReadFrequently: true,
}

function draw({
	ctx,
	arms: { name, hue, shape, parchment },
}: DrawArmsParams): ImageData {
	HERALDRY_NATION.render({ ctx, name, hue, shape, width: TEXTURE_WIDTH })
	const image = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height)
	if (parchment) HERALDRY_AGING.apply(image)
	return image
}

export const HERALDRY_DRAWING = { contextSettings, draw }
