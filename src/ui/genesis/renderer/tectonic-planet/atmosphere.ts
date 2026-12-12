import {
	atmospherePressureFactor,
	atmosphereRimStrength,
} from "@/ui/genesis/renderer/atmosphere-material"
import type {
	TectonicAtmosphere,
	TectonicAtmosphereInput,
} from "@/ui/genesis/renderer/tectonic-planet/types"

// About 71% of Earth's surface is ocean (USGS); at that hydrosphere the
// clouds and land moisture stay as they were tuned.
export const EARTH_HYDROSPHERE = 0.71
// Cloud cover is an offset into the coverage smoothstep window 0.02-0.42.
// A 30%-water world loses 0.12 of it (about a third of the window: clearly
// clearer skies) and a 95%-water world gains 0.07.
const CLOUD_COVER_PER_WATER = 0.3
// Per decade of pressure: the 0.1-100 bar slider spans -0.15 to +0.3, so a
// Venus-like 92 bar pushes most of the globe past the top of the window.
const CLOUD_COVER_PER_PRESSURE_DECADE = 0.15
const EARTH_RIM_STRENGTH = 4
// NASA puts Earth's global mean surface temperature near 15 C.
export const EARTH_MEAN_TEMPERATURE_C = 15
// The shader's sea temperature runs 1.2 units from equator to pole; Earth's
// annual means run about 57 C (27 C at the equator, about -30 C averaged over
// the two poles), so one shader unit is about 48 C.
const SHADER_TEMPERATURE_PER_C = 0.021
// Above Earth's mean, land dries by 0.015 moisture per degree: at 45 C the
// -0.45 shift leaves vegetation only in the wettest belts and along coasts.
const HEAT_DRYNESS_PER_C = 0.015

export function buildTectonicAtmosphere(
	input: TectonicAtmosphereInput,
): TectonicAtmosphere {
	const { palette, settings } = input
	const pressureFactor = atmospherePressureFactor(settings.pressure)
	return {
		cloudCover:
			palette.cloudCover +
			(settings.hydrosphere - EARTH_HYDROSPHERE) * CLOUD_COVER_PER_WATER +
			Math.log10(settings.pressure) * CLOUD_COVER_PER_PRESSURE_DECADE,
		cloudOpacity: Math.min(1, pressureFactor),
		hazeStrength: palette.hazeStrength * pressureFactor,
		rimStrength:
			(EARTH_RIM_STRENGTH * atmosphereRimStrength(settings.pressure)) /
			atmosphereRimStrength(1),
		temperatureOffset:
			(settings.temperature - EARTH_MEAN_TEMPERATURE_C) *
			SHADER_TEMPERATURE_PER_C,
		heatDryness:
			Math.max(0, settings.temperature - EARTH_MEAN_TEMPERATURE_C) *
			HEAT_DRYNESS_PER_C,
	}
}
