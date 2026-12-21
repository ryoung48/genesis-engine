import type {
	HabitabilityBounds,
	HabitabilityParams,
	HabitabilityParts,
	HabitabilityTableParams,
	PreferenceParams,
	BoundsParams,
	LimitParams,
} from "@/model/starreach/generation/habitability/types"
import { GESTALT } from "@/model/starreach/empire-types/gestalt"
import type { ExplainLine } from "@/model/starreach/modifiers/types"
import { SPECIES } from "@/model/starreach/species"
import { TABLES } from "@/model/starreach/tables"

function isMachine({ species }: PreferenceParams): boolean {
	return GESTALT.machineSpecies({ species })
}

function remapForMachine(value: number): number {
	const constants = TABLES.habitability().constants[0]
	if (value === constants.primary) return constants.machinePrimary
	if (value === constants.secondary) return constants.machineSecondary
	if (value === constants.tertiary) return constants.machineTertiary
	return value
}

function preferences({ species }: PreferenceParams): Record<string, number> {
	const table = TABLES.habitability()
	const machine = isMachine({ species })
	const row = table.preferences.find((entry) => entry.idealClass === species.idealClass) ?? table.classPreferences.find((entry) => entry.idealClass === species.idealClass) ?? table.originPreferences.find((entry) => entry.idealClass === species.idealClass)
	const values: Record<string, number> = {}
	for (const [id, value] of Object.entries(row?.values ?? {})) {
		values[id] = machine ? remapForMachine(value) : value
	}
	for (const extra of table.classPreferences) {
		if (!extra.archetypes.includes(species.archetype)) continue
		const always = extra.idealClass === "garden" || (machine && extra.idealClass === "machine")
		if (!always && !species.traits.includes(extra.id)) continue
		for (const [id, value] of Object.entries(extra.values)) {
			values[id] = Math.max(values[id] ?? 0, value)
		}
	}
	const classRow = TABLES.speciesTraits().classes.find((entry) => entry.id === species.speciesClass)
	for (const [id, value] of Object.entries(classRow?.addedHabitability ?? {})) values[id] = (values[id] ?? 0) + value
	return values
}

const machineFloor = GESTALT.CONSTANTS.machineHabitabilityFloor
const climate = {
	machineFloor,
	machineVolcanicFloor: machineFloor - 0.25,
	thermalVolcanicFloor: 0.5,
	thermalColdPenalty: 0.3,
	thermalClass: TABLES.speciesTraits().classes.find((row) => row.id === "infernal")!,
}

function parts({ species, planetClass, homeworld }: HabitabilityParams): HabitabilityParts {
	const constants = TABLES.habitability().constants[0]
	const entry = TABLES.planetClasses().classes.find((candidate) => candidate.id === planetClass)
	if (!entry?.colonizable) return { colonizable: false, base: 0, traits: 0, homeworld: 0, floorAdd: 0, ceilAdd: 0 }
	let base = preferences({ species })[planetClass] ?? 0
	const classBonus = entry.modifiers.find((modifier) => modifier.key === "habitability")
	if (classBonus && classBonus.value > 0) {
		base = Math.max(base, entry.ideal ? constants.habitabilityIdealPlanet : classBonus.value)
	}
	const roboticFloor = isMachine({ species }) ? (planetClass === "volcanic" ? climate.machineVolcanicFloor : climate.machineFloor) : 0
	const thermal = species.speciesClass === "infernal"
	const cold = thermal && climate.thermalClass.removedClasses.includes(planetClass)
	const modifiers: Partial<Record<string, number>> = SPECIES.modifiers({ species })
	return { colonizable: true, base, traits: (modifiers.habitability ?? 0) - (cold ? climate.thermalColdPenalty : 0), homeworld: homeworld ? constants.homeworldHabitability : 0, floorAdd: (modifiers["habitability-floor"] ?? 0) + roboticFloor + (thermal && planetClass === "volcanic" ? climate.thermalVolcanicFloor : 0), ceilAdd: modifiers["habitability-ceil"] ?? 0 }
}

function boundsOf({ found, shift }: BoundsParams): HabitabilityBounds {
	const constants = TABLES.habitability().constants[0]
	return { floor: constants.habitabilityFloor + found.floorAdd + (shift?.floor ?? 0), ceil: constants.habitabilityCeil + found.ceilAdd + (shift?.ceil ?? 0) }
}

function limit({ value, bounds }: LimitParams): number {
	return Math.min(bounds.ceil, Math.max(bounds.floor, value))
}

function bounds(params: HabitabilityParams): HabitabilityBounds {
	return boundsOf({ found: parts(params), shift: params.shift })
}

function of(params: HabitabilityParams): number {
	const found = parts(params)
	if (!found.colonizable) return 0
	return limit({ value: found.base + found.traits + found.homeworld + (params.shift?.tolerance ?? 0), bounds: boundsOf({ found, shift: params.shift }) })
}

function terms(params: HabitabilityParams): ExplainLine[] {
	const found = parts(params)
	if (!found.colonizable) return []
	const raw = found.base + found.traits + found.homeworld + (params.shift?.tolerance ?? 0)
	const lines: ExplainLine[] = [{ source: "Planet class preference", kind: "base", value: found.base }]
	if (found.traits !== 0) lines.push({ source: "Species traits", kind: "term", value: found.traits })
	if (found.homeworld !== 0) lines.push({ source: "Homeworld", kind: "term", value: found.homeworld })
	if ((params.shift?.tolerance ?? 0) !== 0) lines.push({ source: "Colony modifiers", kind: "term", value: params.shift!.tolerance })
	const clamp = limit({ value: raw, bounds: boundsOf({ found, shift: params.shift }) }) - raw
	if (clamp !== 0) lines.push({ source: "Limits", kind: "clamp", value: clamp })
	return lines
}

function table({ species }: HabitabilityTableParams): Record<string, number> {
	const result: Record<string, number> = {}
	for (const entry of TABLES.planetClasses().classes) {
		if (entry.colonizable) result[entry.id] = of({ species, planetClass: entry.id, homeworld: false })
	}
	return result
}

export const SPECIES_HABITABILITY = { climate, preferences, of, bounds, table, terms }
