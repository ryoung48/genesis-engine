import { LANDFORM_CONFIG } from "@/model/geography/terrain/landform-config"
import type { LandformImpactsParams } from "@/model/geography/terrain/landforms/impacts/types"
import { ROCKS } from "@/model/geography/terrain/rocks"
import { RNG } from "@/model/shared/random/rng"

const C = LANDFORM_CONFIG
const ROCK = ROCKS.code

const KEEP_WEIGHT: Record<number, number> = {
	[ROCK.shield]: C.craterKeepOldCraton,
	[ROCK.greenstone]: C.craterKeepOldCraton,
	[ROCK.anorthosite]: C.craterKeepOldCraton,
	[ROCK.gneiss]: C.craterKeepOldCraton,
	[ROCK.granite]: C.craterKeepOldCraton,
	[ROCK.sandstone]: 1,
	[ROCK.limestone]: 1,
	[ROCK.shale]: 1,
	[ROCK.slate]: 1,
	[ROCK.salt]: C.craterKeepVolcanic,
	[ROCK.basalt]: C.craterKeepVolcanic,
	[ROCK.volcanic]: C.craterKeepVolcanic,
	[ROCK.ophiolite]: C.craterKeepVolcanic,
	[ROCK.young]: C.craterKeepYoung,
}

function compute({
	mesh,
	seed,
	planetRadiusKm,
	isLand,
	rock,
	glaciated,
	rainfallAnnual,
	stampedCraters,
}: LandformImpactsParams): Float32Array {
	const n = mesh.numRegions
	const craterKm = new Float32Array(n)
	for (const crater of stampedCraters)
		craterKm[crater.region] = Math.max(
			craterKm[crater.region],
			crater.diameterKm,
		)
	const weight = new Float64Array(n)
	let total = 0
	let landKm2 = 0
	const areaScale = planetRadiusKm * planetRadiusKm
	for (let r = 0; r < n; r++) {
		if (!isLand[r]) continue
		landKm2 += mesh.regionArea[r] * areaScale
		if (glaciated[r]) continue
		const dry = rainfallAnnual[r] < C.craterDryMm ? C.craterKeepDry : 1
		weight[r] = (KEEP_WEIGHT[rock[r]] ?? 1) * dry * mesh.regionArea[r]
		total += weight[r]
	}
	if (total <= 0) return craterKm
	const count = Math.round(
		(C.craterEarthConfirmed * landKm2) / C.craterEarthLandKm2,
	)
	const rng = RNG.createRng({ seed: seed + C.craterSeedOffset })
	const cumulative = new Float64Array(n)
	let run = 0
	for (let r = 0; r < n; r++) {
		run += weight[r]
		cumulative[r] = run
	}
	for (let i = 0; i < count; i++) {
		const target = rng.random() * total
		let lo = 0
		let hi = n - 1
		while (lo < hi) {
			const mid = (lo + hi) >> 1
			if (cumulative[mid] < target) lo = mid + 1
			else hi = mid
		}
		const u = Math.max(rng.random(), Number.EPSILON)
		const diameter = Math.min(
			C.craterMaxKm,
			C.craterMinKm * u ** (-1 / C.craterSizeAlpha),
		)
		craterKm[lo] = Math.max(craterKm[lo], diameter)
	}
	return craterKm
}

export const LANDFORM_IMPACTS = { compute }
