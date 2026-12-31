import type { ShipEntry } from "@/model/history/fleet/catalog/types"
import type { ForceConditions } from "@/model/history/force/types"

export interface StyledUnitParams {
	unit: ShipEntry
	signals: ReadonlyMap<string, number>
}

export interface ComposeFleetParams {
	conditions: ForceConditions
	ships: number
}
