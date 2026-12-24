import type { StationKind } from "@/model/celestial/galaxy/stations/types"
import type { StationGroup } from "@/ui/genesis/renderer/station-style/types"

const LABELS: Record<StationKind, string> = {
	mining: "Mining Town",
	fuel: "Fuel Station",
	trade: "Trade Hub",
	military: "Military Outpost",
	science: "Science Outpost",
	habitat: "Habitat",
	independent: "Independent Station",
	pirate: "Pirate Haven",
}

const GROUPS: Record<StationKind, StationGroup> = {
	mining: "industry",
	fuel: "industry",
	trade: "trade",
	military: "outpost",
	science: "outpost",
	habitat: "habitat",
	independent: "independent",
	pirate: "pirate",
}

export const STATION_STYLE = { LABELS, GROUPS }
