import * as THREE from "three"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"
import { EARTH_MEAN_TEMPERATURE_C } from "@/ui/genesis/renderer/tectonic-planet/atmosphere"
import type {
	TectonicBodyInput,
	TectonicPlanetInput,
	TectonicPlanetSettings,
} from "@/ui/genesis/renderer/tectonic-planet/types"

export const DEFAULT_TECTONIC_TERRAIN: TectonicPlanetSettings = {
	hydrosphere: 1 - DEFAULT_WORLD_PARAMS.landCoverage,
	concentration: 1 - DEFAULT_WORLD_PARAMS.landDistribution,
	sizeVariety: DEFAULT_WORLD_PARAMS.continentSizeVariety,
	plates: DEFAULT_WORLD_PARAMS.numPlates,
	ruggedness: 1,
	craters: DEFAULT_WORLD_PARAMS.craters,
	pressure: DEFAULT_WORLD_PARAMS.pressure,
	temperature: EARTH_MEAN_TEMPERATURE_C,
}

// Mean surface temperature in C. At -30 C the oceans freeze to within reach
// of the equator; at 45 C even the poles sit above the snow line and only
// high peaks keep ice.
export const TEMPERATURE_RANGE = { min: -30, max: 45, step: 1 }

const EXOTIC_ATMOSPHERES: ReadonlySet<string> = new Set([
	"exotic",
	"corrosive",
	"insidious",
])
// Biosphere code 5 is "Small Macroscopic Life": below it life is microbial at
// most and land would show no vegetation from orbit.
const MIN_VEGETATED_BIOSPHERE = 5
const KELVIN_TO_CELSIUS = 273.15
const MIN_PRESSURE_BAR = 0.1
// The map spins a solar tide-locked body so its local +X axis always faces
// the star (solarLockedSpinAngle in the solar-system overlay).
const MAP_SUBSTELLAR = new THREE.Vector3(1, 0, 0)

export function tectonicBodyPlanetInput(
	input: TectonicBodyInput,
): TectonicPlanetInput {
	const { body } = input
	const defaults = DEFAULT_TECTONIC_TERRAIN
	const meanC = body.temperatureEstimate
		? body.temperatureEstimate.mean - KELVIN_TO_CELSIUS
		: defaults.temperature
	return {
		seed: input.seed,
		hex: input.swatchHex,
		paletteKind: EXOTIC_ATMOSPHERES.has(body.atmosphere?.type ?? "")
			? "alien"
			: "earthlike",
		rotation: body.tideLock?.type === "solar" ? "tide-locked" : "spinning",
		substellar: MAP_SUBSTELLAR,
		barren:
			(body.biosphere?.code ?? MIN_VEGETATED_BIOSPHERE) <
			MIN_VEGETATED_BIOSPHERE,
		terrain: {
			...defaults,
			hydrosphere: 1 - body.landCoverage,
			concentration: 1 - (body.landDistribution ?? 1 - defaults.concentration),
			sizeVariety: body.continentSizeVariety ?? defaults.sizeVariety,
			pressure: Math.max(
				MIN_PRESSURE_BAR,
				body.atmosphere?.pressureBar ?? defaults.pressure,
			),
			temperature: Math.min(
				TEMPERATURE_RANGE.max,
				Math.max(TEMPERATURE_RANGE.min, meanC),
			),
		},
		terrainMapSize: input.terrainMapSize,
		cloudsInSurface: true,
	}
}
