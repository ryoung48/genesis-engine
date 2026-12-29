// Weight per unit of each signal the realm shows (see ARMY_CONDITIONS and FLEET_CONDITIONS).
export type Drivers = Readonly<Record<string, number>>

// Tech levels where a kind appears, is fully in use, starts to fade and is gone.
export type TechWindow = readonly [number, number, number, number]

export interface UnitEntry<Service extends string, Arm extends string> {
	key: string
	name: string
	service: Service
	// Only the service split by arm reads it; every other service has one pool.
	arm: Arm
	window: TechWindow
	// Weight without any cause; a unit at 0 exists only where a driver calls for it.
	base: number
	drivers: Drivers
	// Lowest value of each signal the unit cannot do without.
	needs: Drivers
}

export interface ServiceEntry<Service extends string> {
	key: Service
	name: string
	// Share of a settled realm's force at each of the force's tech levels.
	curve: readonly number[]
	drivers: Drivers
}

export interface ArmEntry<Arm extends string> {
	key: Arm
	// Share of the service split by arm at each of the force's tech levels.
	curve: readonly number[]
	drivers: Drivers
}

export interface ForceCatalog<Service extends string, Arm extends string> {
	services: readonly ServiceEntry<Service>[]
	arms: readonly ArmEntry<Arm>[]
	units: readonly UnitEntry<Service, Arm>[]
	// The service whose units are split by arm first.
	splitService: Service
	// Manned by the realm's tribal people instead of by a curve.
	tribalService: Service
	// How strongly tribal people turn out in a settled realm, and when that fades.
	tribes: { turnout: number; until: number; gone: number }
	// The arm that takes what the others leave.
	restArm: Arm | null
	// The arm that grows with how well the realm is mounted.
	mountedArm: Arm | null
	// How many of the heaviest units of each arm are shown before any others.
	leaders: Readonly<Record<Arm, number>>
	// Kinds shown by the split service: slope × log10(count) + offset, within bounds.
	kinds: { slope: number; offset: number; least: number; most: number }
	otherKinds: Readonly<Partial<Record<Service, number>>>
	// A unit whose share comes to less than this is left out.
	fewest: number
}

export interface ForceConditions {
	techLevel: number
	// Part of the people who live as tribes, 0 to 1.
	tribal: number
	// How well the realm is mounted; 1 is typical of settled farmland.
	mounted: number
	// 0 to 1: how strongly the realm shows each cause.
	signals: ReadonlyMap<string, number>
}

export interface ForceUnit {
	name: string
	count: number
}

export interface ForceService<Service extends string = string> {
	key: Service
	name: string
	count: number
	// Largest first.
	units: ForceUnit[]
}

export interface ForceMakeup<Service extends string = string> {
	total: number
	services: ForceService<Service>[]
}

export interface ShareAtParams {
	curve: readonly number[]
	techLevel: number
}

export interface InUseParams {
	window: TechWindow
	techLevel: number
}

export interface WeighParams {
	base: number
	drivers: Drivers
	signals: ReadonlyMap<string, number>
}

export interface Weighed {
	weight: number
	// Something about the realm calls for it, not only its time.
	caused: boolean
}

export interface WeighedUnit<Service extends string, Arm extends string>
	extends Weighed {
	unit: UnitEntry<Service, Arm>
}

export interface ComposeParams<Service extends string, Arm extends string> {
	catalog: ForceCatalog<Service, Arm>
	conditions: ForceConditions
	total: number
}

export interface SharesParams<Service extends string, Arm extends string> {
	catalog: ForceCatalog<Service, Arm>
	conditions: ForceConditions
}

export interface PoolParams<Service extends string, Arm extends string>
	extends SharesParams<Service, Arm> {
	service: Service
	count: number
}
