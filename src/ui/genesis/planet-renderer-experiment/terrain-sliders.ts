import { SLIDER_RANGES } from "@/model/pipelines/genesis-params/ranges"
import type { SliderDef } from "@/ui/genesis/generation/sliders"
import type { TectonicTerrainSlidersInput } from "@/ui/genesis/planet-renderer-experiment/types"
import { TEMPERATURE_RANGE } from "@/ui/genesis/renderer/tectonic-planet/settings"
import type { TectonicPlanetSettings } from "@/ui/genesis/renderer/tectonic-planet/types"

const RUGGEDNESS_RANGE = { min: 0, max: 2, step: 0.05 }

export function buildTectonicTerrainSliders(
	input: TectonicTerrainSlidersInput,
): SliderDef[] {
	const { terrain, setTerrain } = input
	const set =
		(key: keyof TectonicPlanetSettings) =>
		(value: number): void =>
			setTerrain({ ...terrain, [key]: value })
	const minority = terrain.hydrosphere > 0.5 ? "Land" : "Ocean"
	return [
		{
			label: "Hydrosphere",
			help: "Share of the surface covered by water.",
			value: terrain.hydrosphere,
			display: `${Math.round(terrain.hydrosphere * 100)}%`,
			...SLIDER_RANGES.landCoverage,
			set: set("hydrosphere"),
		},
		{
			label: `${minority} Concentration`,
			help: `Higher values cluster the ${minority.toLowerCase()} into one mass; lower values scatter it.`,
			value: terrain.concentration,
			display: terrain.concentration.toFixed(2),
			...SLIDER_RANGES.landDistribution,
			set: set("concentration"),
		},
		{
			label: `${minority} Variation`,
			help: "Makes plates, and the landmasses on them, more equal-sized or more uneven.",
			value: terrain.sizeVariety,
			display: terrain.sizeVariety.toFixed(2),
			...SLIDER_RANGES.continentSizeVariety,
			set: set("sizeVariety"),
		},
		{
			label: "Plates",
			help: "Approximate number of tectonic plates.",
			value: terrain.plates,
			display: `${Math.round(terrain.plates)}`,
			...SLIDER_RANGES.numPlates,
			set: set("plates"),
		},
		{
			label: "Ruggedness",
			help: "Scales the eroded mountain relief on land.",
			value: terrain.ruggedness,
			display: `${terrain.ruggedness.toFixed(2)}x`,
			...RUGGEDNESS_RANGE,
			set: set("ruggedness"),
		},
		{
			label: "Craters",
			help: "Strength of old impact basins.",
			value: terrain.craters,
			display: terrain.craters.toFixed(2),
			...SLIDER_RANGES.craters,
			set: set("craters"),
		},
		{
			label: "Pressure",
			help: "Atmospheric pressure in bars. Thicker air brings more, denser clouds, stronger haze and a brighter rim.",
			value: terrain.pressure,
			display: `${terrain.pressure.toFixed(1)} bar`,
			...SLIDER_RANGES.pressure,
			set: set("pressure"),
		},
		{
			label: "Temperature",
			help: "Mean surface temperature. Colder worlds grow ice caps toward the equator; hotter ones lose their ice and dry out.",
			value: terrain.temperature,
			display: `${Math.round(terrain.temperature)} \u00b0C`,
			...TEMPERATURE_RANGE,
			set: set("temperature"),
		},
	]
}
