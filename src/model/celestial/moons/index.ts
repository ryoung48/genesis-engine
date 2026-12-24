import { MECHANICS } from "@/model/celestial/moons/mechanics"
import {
	type AttachParentTideLocksInput,
	type CapMoonDiameterInput,
	type CappedMoonSize,
	DEFAULT_MOON_ATMOSPHERE as DEFAULT_MOON_ATMOSPHERE_VALUE,
	type GenerateMoonsInput,
	type MoonBody,
	type MoonOrbitRange,
	type ParentTideLockInput,
	type PendingMoon,
	type PlaceMoonOrbitsInput,
	type RollDieInput,
	type RollMoonCountInput,
	type RollMoonDiameterInput,
	type RollMoonEccentricityInput,
	type RollMoonOrbitCandidateInput,
	type RollMoonSizeClassInput,
} from "@/model/celestial/moons/types"
import { ORBIT_BODY } from "@/model/celestial/orbit-body"
import type { TideLock } from "@/model/celestial/orbit-body/types"
// A moon is exactly as "terrestrial" as any planet for density purposes
// (book: "These tables are suitable for terrestrial worlds from Size S to
// Size F") -- reused directly rather than duplicated, so the two can never
// drift apart. See pickDensityEarthRelative's classification param doc
// below for why a moon here never needs its own real classification.
import { ROLLS } from "@/model/celestial/system/generation/rolls"
import { DICE } from "@/model/shared/random/dice"
import { RNG } from "@/model/shared/random/rng"
import { TIME } from "@/model/shared/time"

const TWO_PI = 2 * Math.PI

const ROCHE_PD = 2
const MINIMUM_MOON_SPACING_PD = 0.6
const MINIMUM_MOON_SPACING_SCALE = 0.03
// Band bounds mirror galaxy-gen's rollMoonOrbit (orbits/moons/index.ts)
// directly -- see rollMoonOrbitCandidate below, which ports its roll formula
// verbatim. Kept here (rather than inlined) since placeMoonOrbits also needs
// each band's [min, max] pd bounds to clamp a moon's rolled pd against
// collisions with its neighbors.
const ORBIT_RANGE_CONFIG: Record<
	MoonOrbitRange,
	{ minFactor: number; maxFactor: number }
> = {
	inner: { minFactor: 0, maxFactor: 0.16 },
	middle: { minFactor: 0.16, maxFactor: 0.5 },
	outer: { minFactor: 0.5, maxFactor: 1.0 },
	extreme: { minFactor: 1.0, maxFactor: 1.1 },
}
const MOON_ORBIT_RANGE_ORDER: MoonOrbitRange[] = [
	"inner",
	"middle",
	"outer",
	"extreme",
]

function rollDie({ rng, sides }: RollDieInput): number {
	return rng.randint(1, sides)
}

// Values >90° are kept as-is (not folded back into 0–90) — same convention
// planets use, where axial tilt past 90° is itself what makes a body's spin
// read as retrograde once composed with the render's tilt quaternion (see
// buildMoonMesh), rather than needing a separate retrograde flag.
function rollMoonAxialTiltDeg(rng: ReturnType<typeof RNG.createRng>): number {
	const standard = DICE.roll2d6(rng)
	if (standard <= 4) return rng.uniform(0.01, 0.1)
	if (standard <= 5) return rng.uniform(0.2, 1.2)
	if (standard <= 6) return rng.uniform(1, 6)
	if (standard <= 7) return rng.uniform(7, 12)
	if (standard <= 9) return rng.uniform(10, 35)
	const extreme = rollDie({ rng, sides: 6 })
	if (extreme <= 2) return rng.uniform(20, 70)
	if (extreme <= 4) return rng.uniform(40, 90)
	if (extreme <= 5) return rng.uniform(91, 126)
	return rng.uniform(144, 180)
}

// Rolls a moon's own pre-lock, "naturally" independent sidereal rotation
// period -- the same role rollSiderealDayHours plays for a sibling planet
// (see generate-system-bodies.ts). Tidal locking itself is no longer decided
// here by a flat per-range chance; generate-system-bodies.ts's real-moon path
// now runs the actual DM+roll tide-lock mechanic on top of this baseline (see
// tide-lock.ts's rollMoonTideLock), same as it does for planets. This
// baseline still stands unmodified for callers that don't run that
// enrichment step (post-elevation.ts's tidal-schedule-only moon, whose own
// rotation period is never read downstream).
function rollMoonSiderealDayHours(
	rng: ReturnType<typeof RNG.createRng>,
): number {
	let base = (DICE.roll2d6(rng) - 2) * 3 + 2 + rng.randint(1, 6)
	let rotation = base
	while (base > 40 && rng.randint(1, 6) >= 5) {
		base = (DICE.roll2d6(rng) - 2) * 3 + rng.randint(1, 6)
		rotation += base
	}
	return rotation * rng.uniform(0.95, 1.05)
}

function rollMoonSizeClass({
	rng,
	parentSizeClass,
	parentGroup,
}: RollMoonSizeClassInput): number {
	const roll = rollDie({ rng, sides: 6 })
	let sizeClass = 0
	const giant = parentGroup === "jovian"
	if (roll <= 3 || parentGroup === "asteroid belt") sizeClass = 0
	else if (roll <= 5) sizeClass = rollDie({ rng, sides: 3 }) - 1
	else if (!giant) {
		sizeClass = parentSizeClass - 1 - rollDie({ rng, sides: 6 })
	} else {
		const roll2 = rollDie({ rng, sides: 6 })
		if (roll2 <= 3) sizeClass = rollDie({ rng, sides: 6 })
		else if (roll2 <= 5)
			sizeClass = rollDie({ rng, sides: 6 }) + rollDie({ rng, sides: 6 }) - 2
		else sizeClass = rollDie({ rng, sides: 6 }) + rollDie({ rng, sides: 6 }) + 4
		if (sizeClass === 16 && parentSizeClass === 16) sizeClass = 15
		else if (
			sizeClass === 16 &&
			parentSizeClass === 18 &&
			rollDie({ rng, sides: 6 }) + rollDie({ rng, sides: 6 }) >= 12
		) {
			sizeClass = 17
		}
	}

	if (!giant && sizeClass === parentSizeClass - 2) {
		const adjustmentRoll =
			rollDie({ rng, sides: 6 }) + rollDie({ rng, sides: 6 })
		if (adjustmentRoll === 2) sizeClass = parentSizeClass - 1
		else if (adjustmentRoll === 12) sizeClass = parentSizeClass
	}

	if (sizeClass > parentSizeClass) sizeClass = 0
	return Math.max(0, sizeClass)
}

function rollMoonDiameterKm({ rng, sizeClass }: RollMoonDiameterInput): number {
	const [minKm, maxKm] = ORBIT_BODY.sizeClassToDiameterRangeKm({ sizeClass })
	return rng.uniform(minKm, maxKm)
}

// A moon may be at most a random 25-50% of its planet's diameter: the Moon is
// 27% of Earth, and Charon, at 51% of Pluto, is the largest known ratio (a
// near-binary). The cap fraction is only rolled when the moon could exceed
// the low end, so most moons keep their original random stream.
const MOON_MIN_DIAMETER_CAP_FRACTION = 0.25
const MOON_MAX_DIAMETER_CAP_FRACTION = 0.5

function capMoonDiameter({
	rng,
	sizeClass,
	diameterKm,
	planetDiameterKm,
}: CapMoonDiameterInput): CappedMoonSize {
	if (diameterKm <= planetDiameterKm * MOON_MIN_DIAMETER_CAP_FRACTION) {
		return { sizeClass, diameterKm }
	}
	const capKm =
		planetDiameterKm *
		rng.uniform(MOON_MIN_DIAMETER_CAP_FRACTION, MOON_MAX_DIAMETER_CAP_FRACTION)
	if (diameterKm <= capKm) return { sizeClass, diameterKm }
	return {
		sizeClass: Math.min(
			sizeClass,
			ORBIT_BODY.estimateRockySizeClassFromDiameterKm(capKm),
		),
		diameterKm: capKm,
	}
}

// Direct port of galaxy-gen's rollMoonOrbit (orbits/moons/index.ts):
//   const mod = mor < 60 ? 1 : 0
//   const roll = dice.roll(1, 6) + mod
//   if (roll <= 3) return { range: "inner", pd: ROCHE_PD + mor * uniform(0, 0.16) }
//   if (roll <= 5) return { range: "middle", pd: ROCHE_PD + mor * uniform(0.16, 0.5) }
//   const outerMod = uniform(0.5, 1.1)
//   return { range: outerMod > 1 ? "extreme" : "outer", pd: ROCHE_PD + mor * outerMod }
// Unlike galaxy-gen, the returned pd isn't used as-is -- placeMoonOrbits
// clamps it against this moon's Roche-derived minimum and against its
// neighbors' spacing, since galaxy-gen's own version has no such guard.
function rollMoonOrbitCandidate({ rng, morPd }: RollMoonOrbitCandidateInput): {
	range: MoonOrbitRange
	pd: number
} {
	const mod = morPd < 60 ? 1 : 0
	const roll = rollDie({ rng, sides: 6 }) + mod
	if (roll <= 3) {
		return { range: "inner", pd: ROCHE_PD + morPd * rng.uniform(0, 0.16) }
	}
	if (roll <= 5) {
		return { range: "middle", pd: ROCHE_PD + morPd * rng.uniform(0.16, 0.5) }
	}
	const outerMod = rng.uniform(0.5, 1.1)
	return {
		range: outerMod > 1 ? "extreme" : "outer",
		pd: ROCHE_PD + morPd * outerMod,
	}
}

function placeMoonOrbits({
	moons,
	morPd,
	maxStablePd,
	minimumSpacingPd,
}: PlaceMoonOrbitsInput): Array<PendingMoon & { pd: number }> {
	const placedMoons: Array<PendingMoon & { pd: number }> = []
	let previousOuterPd = ROCHE_PD
	for (const range of MOON_ORBIT_RANGE_ORDER) {
		const rangeMoons = moons
			.filter((moon) => moon.orbitRange === range)
			.sort((a, b) => a.moonMinimumPd - b.moonMinimumPd)
		if (rangeMoons.length === 0) continue
		const config = ORBIT_RANGE_CONFIG[range]
		const rangeMinPd = ROCHE_PD + morPd * config.minFactor
		const rangeMaxPd = Math.min(
			maxStablePd,
			ROCHE_PD + morPd * config.maxFactor,
		)
		for (let index = 0; index < rangeMoons.length; index++) {
			const moon = rangeMoons[index]!
			const reservePd = rangeMoons
				.slice(index + 1)
				.reduce(
					(sum, nextMoon) => sum + nextMoon.radiusPd * 2 + minimumSpacingPd,
					0,
				)
			const minPd = Math.max(
				moon.moonMinimumPd,
				rangeMinPd,
				previousOuterPd + moon.radiusPd + minimumSpacingPd,
			)
			const maxPd = rangeMaxPd - reservePd - moon.radiusPd
			if (maxPd <= minPd) continue
			const pd = Math.min(Math.max(moon.rolledPd, minPd), maxPd)
			placedMoons.push({ ...moon, pd })
			previousOuterPd = pd + moon.radiusPd
		}
	}
	return placedMoons
}

const TIDE_LOCK_TOLERANCE_HOURS = 1e-6

const defaultMoonAtmosphere = DEFAULT_MOON_ATMOSPHERE_VALUE

export const MOON = {
	estimateMoonSizeClassFromDiameter(diameterKm: number): number {
		return ORBIT_BODY.estimateRockySizeClassFromDiameterKm(diameterKm)
	},

	// "Locked" is read
	// off siderealDayHours ≈ orbitalPeriodDays × HOURS_PER_DAY, which is how the lock roll
	// (rollMoonSiderealDayHours, or a preset's ported real rotation period) is
	// already expressed -- this just makes that fact explicit as data instead of
	// leaving callers to re-derive it via a float comparison. Uses a tolerance
	// rather than strict equality: orbitalPeriodDays is itself derived as
	// rotationHours / HOURS_PER_DAY for these ported presets, and re-multiplying by HOURS_PER_DAY
	// doesn't always round-trip exactly (e.g. Callisto's 400.54 comes back as
	// 400.5400000000001), which previously made an actually-locked moon read as
	// unlocked.
	deriveParentTideLock({
		siderealDayHours,
		orbitalPeriodDays,
		parentIdx,
	}: ParentTideLockInput): TideLock | null {
		return Math.abs(siderealDayHours - orbitalPeriodDays * TIME.hoursPerDay) <
			TIDE_LOCK_TOLERANCE_HOURS
			? { type: "planet", target: parentIdx }
			: null
	},

	attachParentTideLocks({
		moons,
		parentIdx,
	}: AttachParentTideLocksInput): MoonBody[] {
		return moons.map((moon) => ({
			...moon,
			tideLock: MOON.deriveParentTideLock({
				siderealDayHours: moon.siderealDayHours,
				orbitalPeriodDays: moon.orbitalPeriodDays,
				parentIdx,
			}),
		}))
	},

	rollMoonCountForParent({
		rng,
		parentGroup,
		parentSizeClass,
		orbitalDistanceAU,
		nearCompanionExclusion = false,
	}: RollMoonCountInput): number {
		if (parentGroup === "asteroid belt") return 0
		let roll = rollDie({ rng, sides: 6 }) + 2
		if (parentSizeClass < 1) roll = 0
		else if (parentSizeClass <= 2) roll = rollDie({ rng, sides: 6 }) - 5
		else if (parentSizeClass <= 9)
			roll = rollDie({ rng, sides: 6 }) + rollDie({ rng, sides: 6 }) - 8
		else if (parentSizeClass <= 15)
			roll = rollDie({ rng, sides: 6 }) + rollDie({ rng, sides: 6 }) - 6
		else if (parentSizeClass <= 16)
			roll =
				rollDie({ rng, sides: 6 }) +
				rollDie({ rng, sides: 6 }) +
				rollDie({ rng, sides: 6 }) -
				7
		else
			roll =
				rollDie({ rng, sides: 6 }) +
				rollDie({ rng, sides: 6 }) +
				rollDie({ rng, sides: 6 }) +
				rollDie({ rng, sides: 6 }) -
				6

		// Book's Significant Moon Quantity DM-1-per-die (p. 54): applies once
		// (never stacked) if this planet's Orbit# is below 1.0 -- ported from
		// galaxy-gen's `MATH.orbits.fromAU(orbit.au) < 1` (orbits/moons/
		// index.ts), where orbit 1 = 0.4 AU (utilities/math/index.ts's
		// orbitAUMapping), so `< 1` on that scale is exactly `< 0.4` AU -- OR if
		// this slot is adjacent to a companion/companion-driven unavailability
		// range (nearCompanionExclusion, resolved by the caller). "Only one DM
		// can apply regardless of the number of conditions."
		if (orbitalDistanceAU < 0.4 || nearCompanionExclusion) {
			roll -=
				parentSizeClass > 16
					? 4
					: parentSizeClass > 15
						? 3
						: parentSizeClass > 2
							? 2
							: 1
		}
		return Math.max(roll, 0)
	},

	rollMoonEccentricity({
		rng,
		range,
		sizeClass,
	}: RollMoonEccentricityInput): number {
		let roll = rollDie({ rng, sides: 6 }) + rollDie({ rng, sides: 6 })
		if (range === "middle") roll += 2
		else if (range === "outer") roll += 4
		else if (range === "extreme") roll += 6
		if (sizeClass > 4) roll -= 6
		if (roll <= 5) return 0
		if (roll <= 7) return rng.uniform(0.01, 0.03)
		if (roll <= 9) return rng.uniform(0.04, 0.09)
		if (roll <= 10) return rng.uniform(0.1, 0.35)
		if (roll <= 11) return rng.uniform(0.15, 0.65)
		return rng.uniform(0.4, 0.9)
	},

	// Generate moons using the galaxy-gen-style size ladder and PD-based orbit bands.
	// Multiple moons may share inner/middle/outer bands as long as minimum spacing is preserved.
	generateMoons({
		count,
		seed,
		planetRadiusKm,
		parentSizeClass,
		orbitalDistanceAU,
		starMassKg,
		parentGroup = "terrestrial",
		luminositySol,
		starAgeGyr,
	}: GenerateMoonsInput): MoonBody[] {
		if (count <= 0) return []

		const rng = RNG.createRng({ seed })
		const planetMassKg = MECHANICS.derivePlanetMassKg(planetRadiusKm)
		const planetRadiusM = planetRadiusKm * 1000
		const planetDiameterM = planetRadiusM * 2
		const planetDiameterKm = planetRadiusKm * 2
		const maxStableM = MECHANICS.maxStableMoonDistanceM({
			orbitalDistanceAU,
			planetMassKg,
			starMassKg,
		})
		const maxStablePd = maxStableM / planetDiameterM
		if (maxStablePd <= ROCHE_PD) return []
		// Ported from galaxy-gen's `orbit.mor = Math.min(hillLimit - 2, 200 +
		// orbits)` (orbits/index.ts) -- without this cap, planets far from their
		// star have huge Hill spheres and produce implausibly high moon PDs, since
		// nothing else bounds how far out "outer"/"extreme" orbits can land.
		const cappedRangePd = Math.min(maxStablePd - ROCHE_PD, 200 + count)
		const morPd = Math.max(cappedRangePd / 1.1, 0.25)
		const minimumSpacingPd = Math.max(
			MINIMUM_MOON_SPACING_PD,
			morPd * MINIMUM_MOON_SPACING_SCALE,
		)

		const periodFromDist = (distM: number) => {
			const T =
				TWO_PI *
				Math.sqrt(
					(distM * distM * distM) /
						(ORBIT_BODY.gravitationalConstantM3KgS2 * planetMassKg),
				)
			return T / TIME.secondsPerDay
		}

		const moons: MoonBody[] = []
		const pendingMoons: PendingMoon[] = []

		for (let i = 0; i < count; i++) {
			const rolledSizeClass = rollMoonSizeClass({
				rng,
				parentSizeClass,
				parentGroup,
			})
			const { sizeClass, diameterKm } = capMoonDiameter({
				rng,
				sizeClass: rolledSizeClass,
				diameterKm: rollMoonDiameterKm({ rng, sizeClass: rolledSizeClass }),
				planetDiameterKm,
			})
			// A moon above sizeClass 15 is jovian-family (galaxy-gen's own
			// moon-spawn branch, mirrored in buildMoonEnvironment's groupHint),
			// same density range as any other jovian. Otherwise this is the exact
			// same book Terrestrial Composition/Density roll every rocky planet
			// uses -- "group"/"classification" are fixed to their non-jovian,
			// non-chthonian defaults here on purpose: this branch never reaches
			// the jovian-family classification chthonian requires, and
			// composition/density no longer depends on classification at all
			// otherwise (see pickDensityEarthRelative), so the moon's real,
			// not-yet-known classification isn't needed to roll its density.
			const densityEarthRelative =
				sizeClass > 15
					? rng.uniform(0.08, 0.35)
					: ROLLS.pickDensityEarthRelative({
							rng,
							group: "terrestrial",
							classification: "tectonic",
							sizeClass,
							orbitalDistanceAU,
							luminositySol,
							starAgeGyr,
						})
			const massKg = ORBIT_BODY.massKgFromEarthRelativeDensity({
				diameterKm,
				densityEarthRelative,
			})
			const moonRadiusM = diameterKm * 500
			const rochePd =
				MECHANICS.rocheLimitM({
					planetRadiusM,
					moonMassKg: massKg,
					moonDiameterM: moonRadiusM * 2,
				}) / planetDiameterM
			const moonMinimumPd = Math.max(rochePd * 1.2, ROCHE_PD + minimumSpacingPd)
			const orbit = rollMoonOrbitCandidate({ rng, morPd })

			pendingMoons.push({
				massKg,
				diameterKm,
				sizeClass,
				moonMinimumPd,
				orbitRange: orbit.range,
				rolledPd: orbit.pd,
				radiusPd: diameterKm / planetDiameterKm / 2,
			})
		}

		for (const moon of placeMoonOrbits({
			moons: pendingMoons,
			morPd,
			maxStablePd,
			minimumSpacingPd,
		})) {
			const { pd, orbitRange, massKg, diameterKm, sizeClass } = moon

			const semiMajorM = pd * planetDiameterM
			const orbitalPeriodDays = periodFromDist(semiMajorM)
			const eccentricity = MOON.rollMoonEccentricity({
				rng,
				range: orbitRange,
				sizeClass,
			})
			const inclinationDeg = ORBIT_BODY.rollInclinationDeg(rng)
			const longitudeOfAscendingNodeDeg = rng.uniform(0, 360)
			const longitudeOfPerihelionDeg = rng.uniform(0, 360)
			const meanAnomalyAtEpochDeg = rng.uniform(0, 360)
			const axialTiltDeg = rollMoonAxialTiltDeg(rng)

			moons.push({
				idx: moons.length + 1,
				massKg,
				diameterKm,
				orbitalPeriodDays,
				siderealDayHours: rollMoonSiderealDayHours(rng),
				eccentricity,
				inclinationDeg,
				longitudeOfAscendingNodeDeg,
				longitudeOfPerihelionDeg,
				meanAnomalyAtEpochDeg,
				axialTiltDeg,
				orbitRange,
				semiMajorAxisPlanetDiameters: pd,
				sizeClass,
				// Fallback only -- generate-system-bodies.ts's sibling-planet path
				// layers a real classification-derived atmosphere/landCoverage on top
				// of these via buildMoonEnvironment(); these defaults only stick for
				// callers (main world's own live moon preview, tidal-schedule-only
				// generation) that don't run that enrichment step.
				atmosphere: DEFAULT_MOON_ATMOSPHERE_VALUE,
				landCoverage: 0,
			})
		}

		return moons
	},
	defaultMoonAtmosphere,
}
