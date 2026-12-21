import type { MapSnapshot } from "@/model/starreach/worker-protocol/types"
import type { MapMode, MapView } from "@/model/starreach/views/types"

export type PaletteParams = {
	map: MapSnapshot
	mapView: MapView
}

export type HexParams = {
	hex: string
}

export type KeyParams = {
	mode: MapMode
	key: string
}
