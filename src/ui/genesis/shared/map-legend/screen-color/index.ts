import * as THREE from "three"
import { uiParchment } from "@/ui/components/tokens"
import { FLAT_LIGHT_INTENSITY } from "@/ui/genesis/shared/constants"
import type {
	ScreenColorInput,
	ScreenLegendInput,
} from "@/ui/genesis/shared/map-legend/screen-color/types"
import type { MapLegend, Rgb } from "@/ui/genesis/shared/map-legend/types"

const LIGHT = FLAT_LIGHT_INTENSITY / Math.PI
const PAPER_TINT = new THREE.Color(uiParchment.tint)

/** Region colours are linear light; this is how the evenly lit map puts one on screen. */
function toScreen({ color, parchment }: ScreenColorInput): Rgb {
	const drawn = new THREE.Color(...color)
	if (parchment) {
		const luma = 0.2126 * drawn.r + 0.7152 * drawn.g + 0.0722 * drawn.b
		drawn
			.lerp(new THREE.Color(luma, luma, luma), 1 - uiParchment.tintSaturation)
			.multiply(PAPER_TINT)
	}
	const { r, g, b } = drawn.multiplyScalar(LIGHT).convertLinearToSRGB()
	return [r, g, b]
}

function apply({ legend, parchment }: ScreenLegendInput): MapLegend {
	const screen = (color: Rgb) => toScreen({ color, parchment })
	const screenEntries = (entries: MapLegend["entries"]) =>
		entries.map(({ stripe, ...entry }) => ({
			...entry,
			color: screen(entry.color),
			...(stripe ? { stripe: screen(stripe) } : {}),
		}))
	return {
		...legend,
		scale: legend.scale && {
			...legend.scale,
			colors: legend.scale.colors.map(screen),
		},
		entries: screenEntries(legend.entries),
		others: screenEntries(legend.others),
	}
}

export const SCREEN_COLOR = { apply }
