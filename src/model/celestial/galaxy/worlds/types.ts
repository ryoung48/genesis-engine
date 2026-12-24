import type {
	GalaxyStar,
	PackedGalaxyStars,
} from "@/model/celestial/galaxy/systems/types"
import type { MoonBody, MoonOrbitRange } from "@/model/celestial/moons/types"
import type {
	OrbitClassification,
	OrbitGroup,
	OrbitZone,
	TideLock,
} from "@/model/celestial/orbit-body/types"
import type {
	SettledBody,
	SettledWorld,
} from "@/model/celestial/planet/seismology/types"
import type { SystemBody } from "@/model/celestial/system/types"

export type WorldComposition =
	| "Exotic Ice"
	| "Mostly Ice"
	| "Mostly Rock"
	| "Rock and Metal"
	| "Mostly Metal"
	| "Compressed Metal"
	| "Carbon"
	| "Hydrogen-Helium Envelope"

export type WorldTideLockStatus = "1:1" | "3:2"

export type WorldFlag =
	| "breathable"
	| "circumbinary"
	| "trojan"
	| "minorRings"
	| "majorRings"
	| "twinMoon"
	| "beltResident"
	| "coOrbital"
	| "mainWorld"

export interface CodeTable<T extends string> {
	encode: (value: T | undefined) => number
	decode: (code: number) => T | undefined
}

export interface WorldCodeTables {
	classification: CodeTable<OrbitClassification>
	group: CodeTable<OrbitGroup>
	zone: CodeTable<OrbitZone>
	composition: CodeTable<WorldComposition>
	orbitRange: CodeTable<MoonOrbitRange>
	tideLockType: CodeTable<TideLock["type"]>
	tideLockStatus: CodeTable<WorldTideLockStatus>
}

export interface WorldColumns {
	// Row of the planet a moon orbits, -1 for a planet or belt.
	parent: Int32Array
	// Index into the star's bodies, or into the parent planet's moons.
	position: Uint16Array
	classification: Uint8Array
	group: Uint8Array
	zone: Uint8Array
	composition: Uint8Array
	orbitRange: Uint8Array
	sizeClass: Int8Array
	tideLockType: Uint8Array
	tideLockStatus: Uint8Array
	atmosphereCode: Int8Array
	hydrosphereCode: Int8Array
	biosphereCode: Int8Array
	habitabilityCode: Int8Array
	resourceRating: Int8Array
	flags: Uint16Array
	// 64-bit because category boundaries and populations use the exact values.
	diameterKm: Float64Array
	landCoverage: Float64Array
	eccentricity: Float64Array
	axialTiltDeg: Float64Array
	siderealDayHours: Float64Array
	// NaN when no estimate was computed.
	temperatureMeanK: Float64Array
}

export interface PackedWorlds extends WorldColumns {
	count: number
	// Shared with Galaxy.systemStarOffset.
	systemStarOffset: Int32Array
	// Row offsets per packed star; each planet is followed by its own moons.
	starWorldOffset: Int32Array
}

export interface WorldTable {
	columns: WorldColumns
	count: number
}

export interface BuildWorldsParams {
	galaxySeed: number
	packed: PackedGalaxyStars
	capitalSystemIndices: Int32Array
	// Ascending. Systems left out get no rows.
	systemIndices: ArrayLike<number>
	// Called with the system's position in systemIndices.
	onSystem: (order: number) => void
}

export type SettledBodies = Map<SystemBody, SettledBody>

export interface AppendStarParams {
	table: WorldTable
	star: GalaxyStar
	settledBodies: SettledBodies
}

export interface AppendWorldParams {
	table: WorldTable
	body: SystemBody | MoonBody
	// Null for an asteroid belt.
	settled: SettledWorld | null
	parent: number
	position: number
	flags: number
}

export interface ResizeColumnsParams {
	columns: WorldColumns
	length: number
}

export interface WorldRowParams {
	worlds: PackedWorlds
	row: number
}

export interface WorldFlagParams extends WorldRowParams {
	flag: WorldFlag
}

export interface WorldSystemParams {
	worlds: PackedWorlds
	systemIndex: number
}

export interface WorldStarParams extends WorldSystemParams {
	starIndex: number
}

export interface WorldRange {
	start: number
	end: number
}
