import { uiTerrainIcons as style } from "@/ui/components/tokens"
import type { DrawFarmParams } from "@/ui/genesis/renderer/terrain-icon-overlay/farms/types"
import { PEN } from "@/ui/genesis/renderer/terrain-icon-overlay/pen"
import type { PlantGroup } from "@/ui/genesis/shared/terrain-icons/types"

const UNITS = 100
/** Fields are seen from the same low angle as the patches of grass. */
const FLATTENING = 0.6
const LARGEST_TURN = 0.4
const REACH: Record<PlantGroup, number> = { single: 0.6, few: 1.3, grove: 2.1 }
const PLOT_WIDTH = 1.3
const LARGEST_SHIFT = 0.25
const LEFT_OUT = 0.08
const FALLOW_SHARE = 0.12
/** Chance that a plot is ploughed the other way from the one before it. */
const TURN_SHARE = 0.7
const PLOT = "M0 0H100V100H0Z"
const ALONG = [14, 38, 62, 86].map((y) => `M6 ${y}H94`).join("")
const ACROSS = [10, 30, 50, 70, 90].map((x) => `M${x} 8V92`).join("")

/** A ragged quilt of plots, each ploughed in strips one way or the other. */
function draw({
	context,
	center: [x, y],
	group,
	silhouetteAlpha,
	roll,
}: DrawFarmParams): void {
	const scale = style.tilePx / style.farmWidth / UNITS
	const turn = LARGEST_TURN * (2 * roll() - 1)
	const [cos, sin] = [Math.cos(turn) * scale, Math.sin(turn) * scale]
	const reach = REACH[group]
	const rows = Math.ceil(reach)
	const columns = Math.ceil(reach / PLOT_WIDTH)
	const width = (style.field.widthPx * UNITS) / style.sizePx.field
	context.strokeStyle = style.field.color
	context.fillStyle = style.field.color
	for (let row = -rows; row <= rows; row++) {
		const shift = LARGEST_SHIFT * (2 * roll() - 1)
		let along = roll() < 0.5
		for (let column = -columns; column <= columns; column++) {
			const middle = (column + shift) * PLOT_WIDTH
			if (roll() < TURN_SHARE) along = !along
			if (Math.hypot(middle, row) > reach * (0.75 + 0.25 * roll())) continue
			if (roll() < LEFT_OUT) continue
			const u = (middle - PLOT_WIDTH / 2) * UNITS
			const v = (row - 0.5) * UNITS
			context.setTransform(
				cos * PLOT_WIDTH,
				sin * PLOT_WIDTH * FLATTENING,
				-sin,
				cos * FLATTENING,
				x + cos * u - sin * v,
				y + (sin * u + cos * v) * FLATTENING,
			)
			context.globalAlpha = silhouetteAlpha
			context.fill(new Path2D(PLOT))
			context.globalAlpha = 1
			if (roll() < FALLOW_SHARE) continue
			PEN.stroke({
				context,
				roll,
				width,
				shake: 1,
				path: along ? ALONG : ACROSS,
			})
		}
	}
}

/** How far the plots spread from the middle of the tile, as a share of its width. */
function reach(group: PlantGroup): number {
	return (REACH[group] + PLOT_WIDTH / 2) / style.farmWidth
}

export const FARMS = { draw, reach }
