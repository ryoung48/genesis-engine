import type { UnitEntry } from "@/model/history/force/types"

export type Service = "regulars" | "levies" | "mercenaries" | "tribesmen"

export type Arm =
	| "foot"
	| "horse"
	| "elephants"
	| "engines"
	| "guard"
	| "support"
	| "armor"
	| "air"

export type ArmyUnitEntry = UnitEntry<Service, Arm>
