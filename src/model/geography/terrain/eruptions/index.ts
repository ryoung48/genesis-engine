import type {
	DrawEruptionsParams,
	Eruption,
	HistoryParams,
	VolcanoVent,
} from "@/model/geography/terrain/eruptions/types"
import { POISSON } from "@/model/shared/random/poisson"
import { RNG } from "@/model/shared/random/rng"

const EARTH_RADIUS_KM = 6371
const WINDOW_YEARS: Record<number, number> = {
	4: 10,
	5: 100,
	6: 500,
	7: 2000,
	8: 20000,
}
const MAX_WINDOW_YEARS = Math.max(...Object.values(WINDOW_YEARS))
const STREAM_SALT = 0xe7a9
const VEI_CLASSES = [4, 5, 6, 7, 8] as const
const RATE_PER_YEAR: Record<number, number> = {
	4: 0.544,
	5: 0.0731,
	6: 0.0139,
	7: 3.56e-4,
	8: 5.9e-5,
}
const LABELS: Record<number, string> = {
	4: "Large",
	5: "Very large",
	6: "Huge",
	7: "Colossal",
	8: "Super",
}

function label(vei: number): string {
	return LABELS[vei]
}

function eligible({ vei, vent }: { vei: number; vent: VolcanoVent }): boolean {
	if (vei === 8) return vent.supervolcano
	if (vei === 4) return true
	return vent.setting !== "hotspot"
}

function classRates({
	vents,
	planetRadiusKm,
}: Pick<HistoryParams, "vents" | "planetRadiusKm">): Record<number, number>[] {
	const scale = (planetRadiusKm / EARTH_RADIUS_KM) ** 2
	const share: Record<number, number> = {}
	for (const vei of VEI_CLASSES) {
		const count = vents.filter((vent) => eligible({ vei, vent })).length
		share[vei] = count > 0 ? (RATE_PER_YEAR[vei] * scale) / count : 0
	}
	return vents.map((vent) => {
		const rates: Record<number, number> = {}
		for (const vei of VEI_CLASSES)
			rates[vei] = eligible({ vei, vent }) ? share[vei] : 0
		return rates
	})
}

function drawEruptions({ vent, rates, seed }: DrawEruptionsParams): Eruption[] {
	const total = VEI_CLASSES.reduce((sum, vei) => sum + rates[vei], 0)
	if (total <= 0) return []
	const rng = RNG.makeRng(((seed ^ STREAM_SALT) + vent.id * 7919) >>> 0)
	const eruptions: Eruption[] = []
	let years = POISSON.wait({ rng, rate: total })
	while (years <= MAX_WINDOW_YEARS) {
		const vei = POISSON.drawClass({
			classes: VEI_CLASSES,
			rates,
			total,
			u: rng(),
		})
		if (years <= WINDOW_YEARS[vei])
			eruptions.push({
				volcano: vent.id,
				region: vent.region,
				setting: vent.setting,
				supervolcano: vent.supervolcano,
				years,
				vei,
			})
		years += POISSON.wait({ rng, rate: total })
	}
	return eruptions
}

function history({ vents, planetRadiusKm, seed }: HistoryParams): Eruption[] {
	const rates = classRates({ vents, planetRadiusKm })
	return vents
		.flatMap((vent, i) => drawEruptions({ vent, rates: rates[i], seed }))
		.sort((a, b) => a.years - b.years)
}

export const ERUPTIONS = { history, label }
