import { uiStarreach } from "@/ui/components/tokens"
import type { HexParams, KeyParams, PaletteParams } from "@/ui/starreach/map/palette/types"

const TOKENS: Record<string, Record<string, string>> = {
	diplomacy: uiStarreach.relation,
	wars: uiStarreach.warSide,
	economy: Object.fromEntries(uiStarreach.economyBin.map((hex, index) => [`bin-${index}`, hex])),
}

function rgbOf({ hex }: HexParams): [number, number, number] {
	const value = hex.replace("#", "")
	return [parseInt(value.slice(0, 2), 16) / 255, parseInt(value.slice(2, 4), 16) / 255, parseInt(value.slice(4, 6), 16) / 255]
}

function cssOf({ mode, key }: KeyParams): string {
	return TOKENS[mode]?.[key] ?? uiStarreach.map.unclaimedColor
}

function colors({ map, mapView }: PaletteParams): Float32Array {
	if (mapView.empireColored) return map.empireColors
	const result = new Float32Array(mapView.legend.length * 3)
	mapView.legend.forEach((entry, index) => {
		if (entry.empire >= 0) result.set(map.empireColors.subarray(3 * entry.empire, 3 * entry.empire + 3), 3 * index)
		else result.set(rgbOf({ hex: cssOf({ mode: mapView.mode, key: entry.key }) }), 3 * index)
	})
	return result
}

function swatches({ map, mapView }: PaletteParams): string[] {
	return mapView.legend.map((entry) => {
		if (entry.empire < 0) return cssOf({ mode: mapView.mode, key: entry.key })
		const base = 3 * entry.empire
		const [r, g, b] = [map.empireColors[base]!, map.empireColors[base + 1]!, map.empireColors[base + 2]!]
		return `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`
	})
}

export const MAP_PALETTE = { rgbOf, colors, swatches }
