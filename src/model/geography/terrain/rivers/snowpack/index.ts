import type { SnowpackTimingParams } from "@/model/geography/terrain/rivers/snowpack/types"

// Degree-month melt: 90 mm of water per °C above freezing per month, about 3 mm/°C/day, inside the 2 to 6 mm/°C/day
// degree-day factors measured on snow (Hock 2003, Journal of Hydrology 282). World Orogen's snowMeltMmPerC.
const MELT_MM_PER_C = 90
// The pack starts empty, so the timing is read from the last of three repeated years, after it has filled and drained
const SPIN_UP_YEARS = 3
const MONTHS = 12

function timing({ surplusMm, temperatureC, out }: SnowpackTimingParams): void {
	let total = 0
	for (let m = 0; m < MONTHS; m++) total += surplusMm[m]
	let snow = 0
	let released = 0
	for (let year = 0; year < SPIN_UP_YEARS; year++) {
		for (let m = 0; m < MONTHS; m++) {
			const t = temperatureC[m]
			let liquid = 0
			if (t < 0) snow += surplusMm[m]
			else {
				const melt = Math.min(snow, MELT_MM_PER_C * t)
				snow -= melt
				liquid = surplusMm[m] + melt
			}
			if (year === SPIN_UP_YEARS - 1) {
				out[m] = liquid
				released += liquid
			}
		}
	}
	// The year's surplus is kept; snow only moves it to the months it melts in. Land that never thaws keeps its own timing
	if (released <= 0) {
		for (let m = 0; m < MONTHS; m++) out[m] = surplusMm[m]
		return
	}
	const scale = total / released
	for (let m = 0; m < MONTHS; m++) out[m] *= scale
}

export const SNOWPACK = {
	timing,
}
