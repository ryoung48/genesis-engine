import type { ForceCatalog, UnitEntry } from "@/model/history/force/types"

export type FleetService =
	| "warships"
	| "levies"
	| "hired"
	| "tribal"
	| "support"

export type FleetArm =
	| "line"
	| "cruisers"
	| "escorts"
	| "coastal"
	| "submarines"
	| "carriers"

// Ways of building ships, each with its own hulls until ocean-going gun ships replace them all.
export type ShipStyle = "galley" | "clinker" | "junk" | "outrigger"

export interface ShipEntry extends UnitEntry<FleetService, FleetArm> {
	// Null for kinds that every shipyard builds.
	style: ShipStyle | null
}

export interface FleetCatalog extends ForceCatalog<FleetService, FleetArm> {
	units: readonly ShipEntry[]
}
