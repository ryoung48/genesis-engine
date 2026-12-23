import type {
	ClassifyRegimesParams,
	GenesisRiverRegimes,
	RiverRegime,
} from "@/model/geography/terrain/rivers/regime/types"

const MONTHS = 12
const REGIMES: readonly RiverRegime[] = [
	"permanent",
	"flood",
	"seasonal",
	"dry",
]

// World Orogen's regime thresholds (finish-config.js). A month is dry under 3% of the mean or under 0.5 m³/s; seven or more
// dry months is dry most of the year; a peak of 2.5 times the mean marks a flood season (the Nile and the snowmelt rivers,
// not the Amazon or the Rhine); the flood season is the months around the peak within 60% of it; a permanent river is fed
// from far upstream where the land's rain is under 35% of its potential evaporation
const DRY_M3S = 0.5
const DRY_SHARE = 0.03
const DRY_MONTHS = 7
const FLOOD_RATIO = 2.5
const FLOOD_SHARE = 0.6
const FAR_FED_ARIDITY = 0.35

function code(regime: RiverRegime): number {
	return REGIMES.indexOf(regime) + 1
}

function of(value: number): RiverRegime | null {
	return REGIMES[value - 1] ?? null
}

function classify({
	flowMonthly,
	numRegions,
	cells,
	rainfallAnnual,
	petMonthly,
}: ClassifyRegimesParams): GenesisRiverRegimes {
	const regime = new Uint8Array(numRegions)
	const floodFrom = new Uint8Array(numRegions)
	const floodTo = new Uint8Array(numRegions)
	const farFed = new Uint8Array(numRegions)
	const q = new Float64Array(MONTHS)
	for (const r of cells) {
		let sum = 0
		let max = 0
		let peak = 0
		let pet = 0
		for (let m = 0; m < MONTHS; m++) {
			q[m] = flowMonthly[m * numRegions + r]
			sum += q[m]
			pet += petMonthly[m * numRegions + r]
			if (q[m] > max) {
				max = q[m]
				peak = m
			}
		}
		const mean = sum / MONTHS
		const dryBelow = Math.max(DRY_M3S, DRY_SHARE * mean)
		let dry = 0
		for (let m = 0; m < MONTHS; m++) if (q[m] < dryBelow) dry++
		const kind: RiverRegime =
			dry >= DRY_MONTHS
				? "dry"
				: dry >= 1
					? "seasonal"
					: max >= FLOOD_RATIO * mean
						? "flood"
						: "permanent"
		regime[r] = code(kind)
		if (kind === "flood") {
			const high = FLOOD_SHARE * max
			let from = peak
			for (let k = 1; k < MONTHS; k++) {
				const prev = (peak - k + MONTHS) % MONTHS
				if (q[prev] < high) break
				from = prev
			}
			let to = peak
			for (let k = 1; k < MONTHS; k++) {
				const next = (peak + k) % MONTHS
				if (next === from || q[next] < high) break
				to = next
			}
			floodFrom[r] = from
			floodTo[r] = to
		}
		if (
			(kind === "permanent" || kind === "flood") &&
			pet > 0 &&
			Math.max(0, rainfallAnnual[r]) < FAR_FED_ARIDITY * pet
		)
			farFed[r] = 1
	}
	return { regime, floodFrom, floodTo, farFed }
}

export const RIVER_REGIME = {
	regimes: REGIMES,
	of,
	classify,
}
