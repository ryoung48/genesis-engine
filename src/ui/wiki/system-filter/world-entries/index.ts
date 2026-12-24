import { GALAXY_WORLDS } from "@/model/celestial/galaxy/worlds"
import type {
	PackedWorlds,
	WorldFlag,
	WorldRowParams,
} from "@/model/celestial/galaxy/worlds/types"
import type { SpecialCircumstance } from "@/ui/wiki/galaxy-generation-panel/types"
import {
	atmosphereCategory,
	biosphereCategory,
	hydrosphereCategory,
	temperatureCategory,
} from "@/ui/wiki/stats/galaxy/galaxy-body-distributions"
import { habitabilityCategoryLabel } from "@/ui/wiki/stats/orbit/formatters"
import type {
	SystemFilterBodyEntry,
	SystemFilterBodyPair,
} from "@/ui/wiki/system-filter/types"

const CIRCUMSTANCE_FLAGS: ReadonlyArray<[WorldFlag, SpecialCircumstance]> = [
	["circumbinary", "Circumbinary"],
	["trojan", "Trojan Orbit"],
	["minorRings", "Minor Rings"],
	["majorRings", "Major Rings"],
	["twinMoon", "Twin Moon"],
	["beltResident", "Asteroid Body"],
	["coOrbital", "Co-Orbital Planet"],
]

function pairForRow({ worlds, row }: WorldRowParams): SystemFilterBodyPair {
	const { codes, hasFlag } = GALAXY_WORLDS
	const habitabilityCode = worlds.habitabilityCode[row]!
	return {
		classification: codes.classification.decode(worlds.classification[row]!)!,
		compositionClass: codes.composition.decode(worlds.composition[row]!),
		zone: codes.zone.decode(worlds.zone[row]!),
		temperatureClass: temperatureCategory(worlds.temperatureMeanK[row]!),
		hydrosphereClass: hydrosphereCategory(worlds.hydrosphereCode[row]!),
		atmosphereClass: atmosphereCategory(worlds.atmosphereCode[row]!),
		breathable: hasFlag({ worlds, row, flag: "breathable" }),
		biosphereClass: biosphereCategory(worlds.biosphereCode[row]!),
		habitabilityClass:
			habitabilityCode === codes.absentLevel
				? undefined
				: habitabilityCategoryLabel(habitabilityCode),
		specialCircumstances: CIRCUMSTANCE_FLAGS.filter(([flag]) =>
			hasFlag({ worlds, row, flag }),
		).map(([, circumstance]) => circumstance),
	}
}

function build(worlds: PackedWorlds): SystemFilterBodyEntry[] {
	return GALAXY_WORLDS.systemIndices(worlds).map((systemIndex) => {
		const entry: SystemFilterBodyEntry = {
			systemIndex,
			planetClassificationTemperaturePairs: [],
			moonClassificationTemperaturePairs: [],
		}
		const { start, end } = GALAXY_WORLDS.systemRange({ worlds, systemIndex })
		for (let row = start; row < end; row++) {
			const pairs =
				worlds.parent[row]! < 0
					? entry.planetClassificationTemperaturePairs
					: entry.moonClassificationTemperaturePairs
			pairs.push(pairForRow({ worlds, row }))
		}
		return entry
	})
}

export const WORLD_ENTRIES = { build }
