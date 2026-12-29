import type { UnitEntry } from "@/model/history/force/types"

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

export type ShipEntry = UnitEntry<FleetService, FleetArm>
