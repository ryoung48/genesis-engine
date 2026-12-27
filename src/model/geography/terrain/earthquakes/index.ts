import type {
	DrawMagnitudeParams,
	DrawQuakesParams,
	FaultSegment,
	HistoryParams,
	Quake,
	QuakeSetting,
	SegmentParams,
	SettingOfParams,
} from "@/model/geography/terrain/earthquakes/types"
import { POISSON } from "@/model/shared/random/poisson"
import { RNG } from "@/model/shared/random/rng"

const EARTH_RADIUS_KM = 6371
const SEGMENT_KM = 300
const WINDOW_YEARS: Record<number, number> = { 7: 10, 8: 50, 9: 200 }
const MAX_WINDOW_YEARS = Math.max(...Object.values(WINDOW_YEARS))
const STREAM_SALT = 0x51e3
const B_VALUE = 1
const QUAKE_CLASSES = [7, 8, 9] as const
const RATE_PER_YEAR: Record<number, number> = { 7: 15, 8: 0.96, 9: 0.04 }
const LABELS: Record<number, string> = { 7: "Major", 8: "Great", 9: "Giant" }
const MAX_MAGNITUDE: Record<QuakeSetting, number> = {
	subduction: 9.5,
	continentalCollision: 8.6,
	continentalTransform: 8,
	continentalRift: 7.6,
	oceanicTransform: 7.9,
	ridge: 6.9,
}
const CLASS_SETTINGS: Record<number, readonly QuakeSetting[]> = {
	7: [
		"subduction",
		"continentalCollision",
		"continentalTransform",
		"continentalRift",
		"oceanicTransform",
	],
	8: ["subduction", "continentalCollision", "continentalTransform"],
	9: ["subduction"],
}

function label(magnitude: number): string {
	return LABELS[Math.floor(magnitude)]
}

function settingOf({
	type,
	hasOcean,
	bothOcean,
}: SettingOfParams): QuakeSetting {
	if (type === 1) return hasOcean ? "subduction" : "continentalCollision"
	if (type === 3) return bothOcean ? "oceanicTransform" : "continentalTransform"
	return hasOcean ? "ridge" : "continentalRift"
}

function segments({
	mesh,
	boundary,
	seeds,
	base,
	planetRadiusKm,
}: SegmentParams): FaultSegment[] {
	const edgeKm = Math.sqrt(
		(4 * Math.PI * planetRadiusKm ** 2) / mesh.numRegions,
	)
	const hops = Math.max(1, Math.round(SEGMENT_KM / 2 / edgeKm))
	const { adjOffset, adjList } = mesh
	const free = new Uint8Array(mesh.numRegions)
	for (const r of seeds) free[r] = 1
	const order = [...seeds].sort((a, b) => base[b] - base[a] || a - b)
	const out: FaultSegment[] = []
	for (const first of order) {
		if (!free[first]) continue
		free[first] = 0
		const regions = [first]
		let frontier = [first]
		for (let hop = 0; hop < hops; hop++) {
			const next: number[] = []
			for (const r of frontier) {
				for (let j = adjOffset[r]; j < adjOffset[r + 1]; j++) {
					const nb = adjList[j]
					if (!free[nb]) continue
					free[nb] = 0
					regions.push(nb)
					next.push(nb)
				}
			}
			frontier = next
		}
		out.push({
			id: out.length,
			setting: settingOf({
				type: boundary.r_boundaryType[first],
				hasOcean: boundary.r_hasOcean[first] === 1,
				bothOcean: boundary.r_bothOcean[first] === 1,
			}),
			regions,
			lengthKm: regions.length * edgeKm,
		})
	}
	return out
}

function classRates({
	segments: list,
	planetRadiusKm,
	rateShare,
}: Pick<HistoryParams, "segments" | "planetRadiusKm" | "rateShare">): Record<
	number,
	number
>[] {
	const scale = rateShare * (planetRadiusKm / EARTH_RADIUS_KM) ** 2
	const share: Record<number, number> = {}
	for (const quakeClass of QUAKE_CLASSES) {
		const eligibleKm = list
			.filter((s) => CLASS_SETTINGS[quakeClass].includes(s.setting))
			.reduce((sum, s) => sum + s.lengthKm, 0)
		share[quakeClass] =
			eligibleKm > 0 ? (RATE_PER_YEAR[quakeClass] * scale) / eligibleKm : 0
	}
	return list.map((s) => {
		const rates: Record<number, number> = {}
		for (const quakeClass of QUAKE_CLASSES)
			rates[quakeClass] = CLASS_SETTINGS[quakeClass].includes(s.setting)
				? share[quakeClass] * s.lengthKm
				: 0
		return rates
	})
}

function drawMagnitude({
	quakeClass,
	setting,
	u,
}: DrawMagnitudeParams): number {
	const span = Math.min(quakeClass + 1, MAX_MAGNITUDE[setting]) - quakeClass
	const tail = 1 - 10 ** (-B_VALUE * span)
	const offset = -Math.log10(1 - u * tail) / B_VALUE
	return Math.floor((quakeClass + offset) * 10) / 10
}

function drawQuakes({ segment, rates, seed }: DrawQuakesParams): Quake[] {
	const total = QUAKE_CLASSES.reduce((sum, c) => sum + rates[c], 0)
	if (total <= 0) return []
	const rng = RNG.makeRng(((seed ^ STREAM_SALT) + segment.id * 7919) >>> 0)
	const quakes: Quake[] = []
	let years = POISSON.wait({ rng, rate: total })
	while (years <= MAX_WINDOW_YEARS) {
		const quakeClass = POISSON.drawClass({
			classes: QUAKE_CLASSES,
			rates,
			total,
			u: rng(),
		})
		const magnitude = drawMagnitude({
			quakeClass,
			setting: segment.setting,
			u: rng(),
		})
		const region = segment.regions[Math.floor(rng() * segment.regions.length)]
		if (years <= WINDOW_YEARS[quakeClass])
			quakes.push({
				segment: segment.id,
				region,
				setting: segment.setting,
				years,
				magnitude,
			})
		years += POISSON.wait({ rng, rate: total })
	}
	return quakes
}

function history({
	segments: list,
	planetRadiusKm,
	rateShare,
	seed,
}: HistoryParams): Quake[] {
	const rates = classRates({ segments: list, planetRadiusKm, rateShare })
	return list
		.flatMap((segment, i) => drawQuakes({ segment, rates: rates[i], seed }))
		.sort((a, b) => a.years - b.years)
}

export const EARTHQUAKES = { segments, history, label }
