import React, { useMemo } from "react"
import type { MapView } from "@/model/starreach/views/types"
import type { MapSnapshot } from "@/model/starreach/worker-protocol/types"
import { cx } from "@/ui/components/lib"
import { uiStarreach } from "@/ui/components/tokens"
import { MAP_PALETTE } from "@/ui/starreach/map/palette"

interface MapLegendProps {
	map: MapSnapshot
	mapView: MapView
}

export const MapLegend: React.FC<MapLegendProps> = ({ map, mapView }) => {
	const swatches = useMemo(() => MAP_PALETTE.swatches({ map, mapView }), [map, mapView])
	if (mapView.legend.length === 0) return null
	return (
		<div className={cx(uiStarreach.cardFloat, uiStarreach.map.legend)}>
			{mapView.legend.map((entry, index) => (
				<span key={entry.key} className={uiStarreach.map.legendItem}>
					<span className={uiStarreach.map.legendSwatch} style={{ backgroundColor: swatches[index] }} />
					{entry.label}
				</span>
			))}
		</div>
	)
}
