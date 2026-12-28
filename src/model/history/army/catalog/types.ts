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

// Weight per unit of each signal the realm shows (see ARMY_CONDITIONS).
export type Drivers = Readonly<Record<string, number>>

// Tech levels where a unit appears, is fully in use, starts to fade and is gone.
export type TechWindow = readonly [number, number, number, number]

export interface UnitEntry {
	key: string
	name: string
	service: Service
	// Only regulars are split by arm; every other service has one pool.
	arm: Arm
	window: TechWindow
	// Weight without any cause; a unit at 0 exists only where a driver calls for it.
	base: number
	drivers: Drivers
	// Lowest value of each signal the unit cannot do without.
	needs: Drivers
}

export interface ServiceEntry {
	key: Service
	name: string
	// Share of a settled realm's army at each of the catalog's tech levels.
	curve: readonly number[]
	drivers: Drivers
}

export interface ArmEntry {
	key: Arm
	// Share of the regulars at each of the catalog's tech levels; foot takes the rest.
	curve: readonly number[]
	drivers: Drivers
}

export interface ShareAtParams {
	curve: readonly number[]
	techLevel: number
}

export interface InUseParams {
	window: TechWindow
	techLevel: number
}
