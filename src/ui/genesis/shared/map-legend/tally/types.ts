import type { LegendEntry } from "@/ui/genesis/shared/map-legend/types"

export interface TallyParams<Key> {
	regions: number
	keyAt: (region: number) => Key | null
	entryOf: (key: Key) => LegendEntry
}
