import type {
	CatalogSwatchParams,
	SwatchCatalog,
} from "@/ui/genesis/wiki-bridge/catalog-swatch/types"

const GOLDEN_ANGLE = 137.508
const LIGHTNESS = [44, 56, 36]
const START_HUE: Record<SwatchCatalog, number> = {
	tenet: 0,
	tradition: 47,
	ethos: 211,
}

function color({ catalog, index }: CatalogSwatchParams): string {
	const hue = (START_HUE[catalog] + index * GOLDEN_ANGLE) % 360
	return `hsl(${hue.toFixed(1)} 58% ${LIGHTNESS[index % LIGHTNESS.length]}%)`
}

export const CATALOG_SWATCH = { color }
