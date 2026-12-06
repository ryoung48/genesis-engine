import type {
	CatalogParams,
	DrawVolcanoParams,
	Volcano,
} from "@/model/geography/terrain/eruptions/types"
import { POISSON } from "@/model/shared/random/poisson"
import { RNG } from "@/model/shared/random/rng"

const EARTH_RADIUS_KM = 6371
const PAST_YEARS = 10000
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

function eligible({
	vei,
	vent,
}: {
	vei: number
	vent: CatalogParams["vents"][number]
}): boolean {
	if (vei === 8) return vent.supervolcano
	if (vei === 4) return true
	return vent.setting !== "hotspot"
}

function classRates({
	vents,
	planetRadiusKm,
}: Pick<CatalogParams, "vents" | "planetRadiusKm">): Record<number, number>[] {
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

function drawVolcano({ vent, rates, seed }: DrawVolcanoParams): Volcano {
	const rng = RNG.makeRng(((seed ^ STREAM_SALT) + vent.id * 7919) >>> 0)
	const total = VEI_CLASSES.reduce((sum, vei) => sum + rates[vei], 0)
	const wait = () => POISSON.wait({ rng, rate: total })
	const draw = () =>
		POISSON.drawClass({ classes: VEI_CLASSES, rates, total, u: rng() })
	const next = { years: wait(), vei: 0 }
	const last = { years: wait(), vei: 0 }
	next.vei = draw()
	last.vei = draw()
	let largestPastVei: number | null = null
	if (last.years <= PAST_YEARS) {
		largestPastVei = last.vei
		for (const vei of VEI_CLASSES) {
			if (vei <= last.vei) continue
			const earlier = 1 - Math.exp(-rates[vei] * (PAST_YEARS - last.years))
			if (rng() < earlier) largestPastVei = vei
		}
	}
	return {
		id: vent.id,
		region: vent.region,
		setting: vent.setting,
		supervolcano: vent.supervolcano,
		last,
		next,
		largestPastVei,
	}
}

function catalog({ vents, planetRadiusKm, seed }: CatalogParams): Volcano[] {
	const rates = classRates({ vents, planetRadiusKm })
	return vents.map((vent, i) => drawVolcano({ vent, rates: rates[i], seed }))
}

export const ERUPTIONS = { catalog, label }
