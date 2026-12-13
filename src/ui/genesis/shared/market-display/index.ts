import type { RgbColor } from "@/model/shared/color/color-interpolation/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type { MarketNameParams } from "@/ui/genesis/shared/market-display/types"
import {
	basinColor,
	UNOWNED_GRAY,
} from "@/ui/genesis/shared/region-colors/palette"
import { rgbToCss } from "@/ui/genesis/shared/ui-format"

function locations(world: SerializedGenesisWorld): Int32Array {
	return Int32Array.from(world.markets ?? [], (center, province) => {
		if (center !== province) return -1
		const anchor = world.settlementRegions?.[center] ?? -1
		return anchor >= 0 ? anchor : (world.provinces?.seeds[center] ?? -1)
	})
}

function names({ world, provinceName }: MarketNameParams): string[] {
	return Array.from(world.markets ?? [], (center, province) =>
		center === province ? provinceName(province) : "",
	)
}

function provinceCounts(markets: Int32Array): Uint32Array {
	const counts = new Uint32Array(markets.length)
	for (const center of markets) {
		if (center >= 0) counts[center]++
	}
	return counts
}

function colors(world: SerializedGenesisWorld): RgbColor[] {
	const { markets } = world
	if (!markets) return []
	const centerColors = Array.from(markets, (center, province) =>
		center === province ? basinColor(center) : UNOWNED_GRAY,
	)
	return Array.from(markets, (center) => centerColors[center] ?? UNOWNED_GRAY)
}

function color(center: number): string {
	return rgbToCss(basinColor(center))
}

function metrics(
	world: SerializedGenesisWorld,
): { needs: Float64Array } | null {
	const data = world.manufactures
	if (!data) return null
	return { needs: Float64Array.from(data.needsMetOverall) }
}

export const MARKET_DISPLAY = {
	locations,
	names,
	colors,
	color,
	provinceCounts,
	metrics,
}
