import { MECHANICS } from "@/model/celestial/moons/mechanics"
import { PLANET } from "@/model/celestial/planet"
import { STAR } from "@/model/celestial/star"
import type {
	HomeworldAtDistanceInput,
	HomeworldMoonsInput,
	HomeworldTemperatureInput,
	SettleHomeworldInput,
} from "@/model/celestial/system/generation/homeworld-orbit/types"
import type { SystemBody } from "@/model/celestial/system/types"
import { TIME } from "@/model/shared/time"

// A moved homeworld lands this far inside the temperate band, so it doesn't
// read as sitting exactly on the freezing or hot boundary.
const BAND_MARGIN_K = 5
const SEARCH_STEP = 1.05
const MAX_SEARCH_STEPS = 60
const BISECTION_STEPS = 20

function withMoons({ homeworld, moons }: HomeworldMoonsInput): SystemBody {
	const { tideLock } = homeworld
	const lostLockPartner =
		tideLock?.type === "lunar" &&
		!moons.some((moon) => moon.idx === tideLock.target)
	if (!lostLockPartner) return { ...homeworld, moons }
	return {
		...homeworld,
		moons,
		tideLock: null,
		tideLockStatus: PLANET.deriveTideLockStatus({
			siderealDayHours: homeworld.siderealDayHours,
			orbitalPeriodDays: homeworld.orbitalPeriodDays,
			tideLock: null,
		}),
	}
}

function atDistance({
	homeworld,
	starMassSol,
	starMassKg,
	orbitalDistanceAU,
}: HomeworldAtDistanceInput): SystemBody {
	const orbitalPeriodDays =
		STAR.getKeplerYearYears({ orbitalDistanceAU, massSol: starMassSol }) *
		TIME.astronomicalDaysPerYear
	// A day locked to the star (1:1 or 3:2) keeps its ratio to the new year.
	const spinFollowsYear =
		homeworld.tideLock?.type === "solar" || homeworld.tideLockStatus === "3:2"
	const siderealDayHours = spinFollowsYear
		? homeworld.siderealDayHours *
			(orbitalPeriodDays / homeworld.orbitalPeriodDays)
		: homeworld.siderealDayHours
	// Moving closer to the star shrinks the region where a moon stays bound, by
	// the same limit MOON.generateMoons places moons within.
	const maxMoonDistanceM = MECHANICS.maxStableMoonDistanceM({
		orbitalDistanceAU,
		planetMassKg: MECHANICS.derivePlanetMassKg(homeworld.diameterKm / 2),
		starMassKg,
	})
	return withMoons({
		homeworld: {
			...homeworld,
			orbitalDistanceAU,
			orbitalPeriodDays,
			siderealDayHours,
			tideLockStatus: PLANET.deriveTideLockStatus({
				siderealDayHours,
				orbitalPeriodDays,
				tideLock: homeworld.tideLock,
			}),
		},
		moons: homeworld.moons.filter(
			(moon) =>
				(moon.semiMajorAxisPlanetDiameters ?? 0) *
					homeworld.diameterKm *
					1000 <=
				maxMoonDistanceM,
		),
	})
}

function meanK({
	homeworld,
	seismologyContext,
}: HomeworldTemperatureInput): number {
	return PLANET.settleBody({
		body: homeworld,
		deviation: PLANET.estimateDeviationFromOrbitalDistance({
			orbitalDistanceAU: homeworld.orbitalDistanceAU,
			luminositySol: seismologyContext.starLuminositySol,
		}),
		context: seismologyContext,
		withTrace: false,
	})!.climate.temperatureEstimate.mean
}

function moveToTemperateOrbit({
	homeworld,
	starMassSol,
	starMassKg,
	minimumAU,
	maximumAU,
	seismologyContext,
}: SettleHomeworldInput): SystemBody | null {
	const { minK, maxK } = PLANET.temperateBandK
	const originalAU = homeworld.orbitalDistanceAU
	const originalMean = meanK({ homeworld, seismologyContext })
	if (originalMean > minK && originalMean <= maxK) return homeworld

	const tooHot = originalMean > maxK
	const isSettled = (orbitalDistanceAU: number) => {
		const mean = meanK({
			homeworld: atDistance({
				homeworld,
				starMassSol,
				starMassKg,
				orbitalDistanceAU,
			}),
			seismologyContext,
		})
		return tooHot ? mean <= maxK - BAND_MARGIN_K : mean >= minK + BAND_MARGIN_K
	}

	let unsettledAU = originalAU
	let settledAU: number | null = null
	for (let step = 1; step <= MAX_SEARCH_STEPS; step++) {
		const candidateAU = Math.min(
			maximumAU,
			Math.max(minimumAU, originalAU * SEARCH_STEP ** (tooHot ? step : -step)),
		)
		if (candidateAU === unsettledAU) break
		if (isSettled(candidateAU)) {
			settledAU = candidateAU
			break
		}
		unsettledAU = candidateAU
	}
	if (settledAU === null) return null

	for (let step = 0; step < BISECTION_STEPS; step++) {
		const middleAU = (settledAU + unsettledAU) / 2
		if (isSettled(middleAU)) settledAU = middleAU
		else unsettledAU = middleAU
	}
	return atDistance({
		homeworld,
		starMassSol,
		starMassKg,
		orbitalDistanceAU: settledAU,
	})
}

function withoutHottestMoon({
	homeworld,
	seismologyContext,
}: HomeworldTemperatureInput): SystemBody {
	const candidates = homeworld.moons.map((dropped) => {
		const candidate = withMoons({
			homeworld,
			moons: homeworld.moons.filter((moon) => moon !== dropped),
		})
		return {
			candidate,
			mean: meanK({ homeworld: candidate, seismologyContext }),
		}
	})
	return candidates.reduce((coolest, next) =>
		next.mean < coolest.mean ? next : coolest,
	).candidate
}

// Distance only changes the heat a homeworld gets from its star. When a close
// or massive moon heats it past the band at any distance, that moon is dropped,
// as rollSafeMoonEccentricity already does for moons that can't survive.
function settle(params: SettleHomeworldInput): SystemBody {
	const settled = moveToTemperateOrbit(params)
	if (settled) return settled
	if (params.homeworld.moons.length === 0) return params.homeworld
	return settle({ ...params, homeworld: withoutHottestMoon(params) })
}

export const HOMEWORLD_ORBIT = {
	settle,
}
