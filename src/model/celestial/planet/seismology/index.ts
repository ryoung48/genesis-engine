import type { MoonBody } from "@/model/celestial/moons/types"
import { ORBIT_BODY } from "@/model/celestial/orbit-body"
import type {
	AtmosphereProfile,
	BiosphereProfile,
	CloudCoverProfile,
	OrbitClassification,
	OrbitGroup,
	TemperatureEstimate,
	TideLock,
} from "@/model/celestial/orbit-body/types"
import { BIOSPHERE } from "@/model/celestial/planet/biosphere"
import { CLOUD_COVER } from "@/model/celestial/planet/cloud-cover"
import { ENVIRONMENT } from "@/model/celestial/planet/environment"
import { HYDROSPHERE } from "@/model/celestial/planet/environment/classification/hydrosphere"
import { TEMPERATURE } from "@/model/celestial/planet/environment/temperature"
import { HABITABILITY } from "@/model/celestial/planet/habitability"
import { LIGHT } from "@/model/celestial/planet/light"
import { MAGNETIC_FIELD } from "@/model/celestial/planet/magnetic-field"
import { HEATING } from "@/model/celestial/planet/seismology/heating"
import { RECLASSIFY } from "@/model/celestial/planet/seismology/reclassify"
import { TECTONIC_TYPE } from "@/model/celestial/planet/seismology/tectonic-type"
import type {
	DescribeBodyInput,
	DescribeCloudCoverInput,
	DescribeMoonInput,
	SeedForMoonInput,
	SeismologyProfile,
	SettleBodyInput,
	SettleClimateInput,
	SettledBody,
	SettledWorld,
	SettleMoonInput,
	SettleSystemInput,
	SystemSeismologyInput,
	WorldClimate,
} from "@/model/celestial/planet/seismology/types"
import { WEATHER } from "@/model/celestial/planet/weather"
import type { SystemBody } from "@/model/celestial/system/types"
import { RNG } from "@/model/shared/random/rng"

function authoredSolPath(path: string | undefined): string | undefined {
	return path?.startsWith("/textures/celestial/sol/") ? path : undefined
}

function seedForBody(body: SystemBody): number {
	return (body.idx + 2) * 10_007 + Math.round(body.orbitalDistanceAU * 1_000)
}

function seedForMoon({ parent, moon }: SeedForMoonInput): number {
	return (
		(parent.idx + 2) * 100_003 +
		moon.idx * 10_007 +
		Math.round((moon.semiMajorAxisPlanetDiameters ?? 0) * 1_000)
	)
}

// Ported from galaxy-gen's TEMPERATURE.finalize -- computes the closed-form
// mean/high/low estimate right after totalHeating is known, and applies its
// mean > 1000K boil-off side effect to hydrosphereCode/hydrosphere (see
// TemperatureEstimate's doc in orbit-body/types.ts). Shared by the body and
// moon seismology passes, and by applySystemSeismology's body reclassify
// branch (which may change hydrosphereCode/atmosphere after this first runs).
function withTemperatureEstimate(params: {
	starLuminositySol: number
	orbitalDistanceAU: number
	eccentricity: number
	albedo?: number
	greenhouseFactor?: number
	hydrosphereCode?: number
	pressureBar?: number
	axialTiltDeg: number
	orbitalPeriodDays: number
	siderealDayHours: number
	tideLock?: TideLock | null
	seismologyTotal: number
	group: OrbitGroup
	seed: number
}): {
	temperatureEstimate: TemperatureEstimate
	hydrosphereCode: number
	hydrosphere?: ReturnType<typeof HYDROSPHERE.buildProfile>
} {
	const hydrosphereCode = params.hydrosphereCode ?? 0
	const temperatureEstimate = TEMPERATURE.finalize({
		luminositySol: params.starLuminositySol,
		orbitalDistanceAU: params.orbitalDistanceAU,
		eccentricity: params.eccentricity,
		albedo: params.albedo ?? 0,
		greenhouseFactor: params.greenhouseFactor ?? 0,
		hydrosphereCode,
		pressureBar: params.pressureBar ?? 0,
		axialTiltDeg: params.axialTiltDeg,
		orbitalPeriodDays: params.orbitalPeriodDays,
		siderealDayHours: params.siderealDayHours,
		tideLock: params.tideLock,
		seismologyTotal: params.seismologyTotal,
		group: params.group,
	})
	if (temperatureEstimate.boiledOffHydrosphereCode === undefined) {
		return { temperatureEstimate, hydrosphereCode }
	}
	const boiledCode = temperatureEstimate.boiledOffHydrosphereCode
	return {
		temperatureEstimate,
		hydrosphereCode: boiledCode,
		hydrosphere: HYDROSPHERE.buildProfile({
			rng: RNG.createRng({ seed: params.seed }),
			code: boiledCode,
		}),
	}
}

// Ported from galaxy-gen's BIOSPHERE.get -- run right after
// withTemperatureEstimate since it needs temperatureEstimate.mean. Shared by
// the body and moon seismology passes, and by applySystemSeismology's body
// reclassify branch.
function withBiosphere(params: {
	withTrace: boolean
	starAgeGyr: number
	atmosphere?: AtmosphereProfile | null
	temperatureMeanK: number
	temperatureHighK: number
	temperatureLowK: number
	hydrosphereCode?: number
	classification: OrbitClassification
	impactZone?: boolean
	isMainWorld?: boolean
	seed: number
	/** Earth and every Earth-clone main world come in with a hand-authored
	 * biosphere (see SOL_DATA's Earth seed / EARTH_SEED.biosphere) that must
	 * survive the seismology pass unchanged instead of being re-rolled. */
	preset?: BiosphereProfile
	asteroidImpacts?: boolean
}): { biosphere: BiosphereProfile; atmosphere?: AtmosphereProfile } {
	if (params.preset) return { biosphere: params.preset }
	return BIOSPHERE.get({
		withTrace: params.withTrace,
		rng: RNG.createRng({ seed: params.seed }),
		starAgeGyr: params.starAgeGyr,
		atmosphere: params.atmosphere,
		temperatureMeanK: params.temperatureMeanK,
		temperatureHighK: params.temperatureHighK,
		temperatureLowK: params.temperatureLowK,
		hydrosphereCode: params.hydrosphereCode,
		classification: params.classification,
		impactZone: params.impactZone,
		isMainWorld: params.isMainWorld,
		asteroidImpacts: params.asteroidImpacts,
	})
}

function settleClimate({
	world,
	environment,
	orbitalDistanceAU,
	eccentricity,
	classification,
	group,
	seismologyTotal,
	starAgeGyr,
	starLuminositySol,
	seed,
	preset,
	withTrace,
}: SettleClimateInput): WorldClimate {
	const { temperatureEstimate, hydrosphereCode, hydrosphere } =
		withTemperatureEstimate({
			starLuminositySol,
			orbitalDistanceAU,
			eccentricity,
			albedo: world.albedo,
			greenhouseFactor: environment.greenhouseFactor,
			hydrosphereCode: environment.hydrosphereCode,
			pressureBar: environment.atmosphere?.pressureBar,
			axialTiltDeg: world.axialTiltDeg,
			orbitalPeriodDays: world.orbitalPeriodDays,
			siderealDayHours: world.siderealDayHours,
			tideLock: world.tideLock,
			seismologyTotal,
			group,
			seed,
		})
	const { biosphere, atmosphere: convertedAtmosphere } = withBiosphere({
		withTrace,
		starAgeGyr,
		atmosphere: environment.atmosphere,
		temperatureMeanK: temperatureEstimate.mean,
		temperatureHighK: temperatureEstimate.high,
		temperatureLowK: temperatureEstimate.low,
		hydrosphereCode,
		classification,
		impactZone: world.impactZone,
		isMainWorld: world.isMainWorld,
		seed,
		preset,
		asteroidImpacts: world.asteroidImpacts,
	})
	return {
		temperatureEstimate,
		hydrosphereCode,
		hydrosphere: hydrosphere ?? environment.hydrosphere,
		atmosphere: convertedAtmosphere ?? environment.atmosphere,
		biosphere,
	}
}

function settleBody({
	body,
	deviation,
	context,
	withTrace,
}: SettleBodyInput): SettledWorld | null {
	if (body.group === "asteroid belt") return null
	const { starAgeGyr, starLuminositySol, spectralClass } = context
	const surfaceTidesHeating = context.getSurfaceTidesHeatingForBody?.(body) ?? 0
	const residualHeating = HEATING.computeResidualHeating({
		sizeClass: body.sizeClass,
		starAgeGyr,
		densityEarthRelative: body.density?.earthRelative ?? 0,
		moonSizeClassTotal: body.moons.reduce(
			(sum, moon) => sum + (moon.sizeClass ?? 0),
			0,
		),
		isMoon: false,
		group: body.group,
	})
	const totalHeating = residualHeating + surfaceTidesHeating
	const seed = seedForBody(body)
	const formed = settleClimate({
		withTrace,
		world: body,
		environment: body,
		orbitalDistanceAU: body.orbitalDistanceAU,
		eccentricity: body.eccentricity,
		classification: body.classification,
		group: body.group,
		seismologyTotal: totalHeating,
		starAgeGyr,
		starLuminositySol,
		seed,
		preset: body.biosphere,
	})
	const zone = TEMPERATURE.zoneFromDeviation(deviation)
	const classification = RECLASSIFY.nextSeismologyClass({
		current: body.classification,
		group: body.group,
		zone,
		tidalHeating: 0,
		totalHeating,
		seed,
	})
	const reclassified =
		classification === body.classification
			? null
			: ENVIRONMENT.buildClassificationEnvironment({
					rng: RNG.createRng({ seed }),
					group: body.group,
					classification,
					sizeClass: body.sizeClass,
					zone,
					deviation,
					spectralClass,
					diameterKm: body.diameterKm,
					massKg: body.massKg,
					isPrimaryWorld: body.isMainWorld,
					greenhouseMode: body.isMainWorld ? "estimate" : "roll",
					starAgeGyr,
				})
	const climate = reclassified
		? settleClimate({
				withTrace,
				world: body,
				environment: reclassified,
				orbitalDistanceAU: body.orbitalDistanceAU,
				eccentricity: body.eccentricity,
				classification,
				group: body.group,
				seismologyTotal: totalHeating,
				starAgeGyr,
				starLuminositySol,
				seed,
				preset: formed.biosphere,
			})
		: formed
	return {
		classification,
		reclassified,
		residualHeating,
		tidalHeating: 0,
		surfaceTidesHeating,
		totalHeating,
		formed,
		climate,
		habitability: HABITABILITY.get({
			withTrace,
			sizeClass: body.sizeClass,
			atmosphere: climate.atmosphere,
			hydrosphereCode: climate.hydrosphereCode,
			temperatureMeanK: climate.temperatureEstimate.mean,
			temperatureHighK: climate.temperatureEstimate.high,
			temperatureLowK: climate.temperatureEstimate.low,
			gravityG: body.gravityG,
			tideLockedToStar: body.tideLock?.type === "solar",
			seismologyTotal: totalHeating,
			surfaceTidesHeating,
			asteroidImpacts: reclassified ? undefined : body.asteroidImpacts,
		}),
	}
}

function settleMoon({
	parent,
	moon,
	deviation,
	context,
	withTrace,
}: SettleMoonInput): SettledWorld {
	const { starAgeGyr, starLuminositySol, spectralClass } = context
	const surfaceTidesHeating =
		context.getSurfaceTidesHeatingForMoon?.({ parent, moon }) ?? 0
	const sizeClass = moon.sizeClass ?? 0
	const group = moon.group ?? ENVIRONMENT.classifyGroup({ sizeClass })
	const residualHeating = HEATING.computeResidualHeating({
		sizeClass,
		starAgeGyr,
		densityEarthRelative: moon.density?.earthRelative ?? 0,
		moonSizeClassTotal: 0,
		isMoon: true,
		group,
	})
	const tidalHeating = HEATING.computeMoonTidalHeating({ parent, moon })
	const totalHeating = residualHeating + tidalHeating + surfaceTidesHeating
	const zone = TEMPERATURE.zoneFromDeviation(deviation)
	const currentClassification = moon.classification ?? "rockball"
	const seed = seedForMoon({ parent, moon })
	const classification = RECLASSIFY.nextSeismologyClass({
		current: currentClassification,
		group,
		zone,
		tidalHeating,
		totalHeating,
		seed,
	})
	const reclassified =
		classification === currentClassification
			? null
			: ENVIRONMENT.buildClassificationEnvironment({
					rng: RNG.createRng({ seed }),
					group,
					classification,
					sizeClass,
					zone,
					deviation,
					spectralClass,
					diameterKm: moon.diameterKm,
					massKg: moon.massKg,
					isPrimaryWorld: moon.isMainWorld === true,
					greenhouseMode: moon.isMainWorld ? "estimate" : "roll",
					starAgeGyr,
				})
	// Ported from galaxy-gen's finalize using `parent?.eccentricity ??
	// orbit.eccentricity` -- a moon's temperature swing is driven by its
	// planet's eccentricity around the star, not the moon's own (much
	// smaller) eccentricity around the planet.
	const climate = settleClimate({
		withTrace,
		world: moon,
		environment: reclassified
			? {
					atmosphere: reclassified.atmosphere ?? moon.atmosphere,
					hydrosphereCode: reclassified.hydrosphereCode,
					hydrosphere: reclassified.hydrosphere,
					greenhouseFactor: reclassified.greenhouseFactor,
				}
			: moon,
		orbitalDistanceAU: parent.orbitalDistanceAU,
		eccentricity: parent.eccentricity,
		classification,
		group,
		seismologyTotal: totalHeating,
		starAgeGyr,
		starLuminositySol,
		seed,
		preset: moon.biosphere,
	})
	return {
		classification,
		reclassified,
		residualHeating,
		tidalHeating,
		surfaceTidesHeating,
		totalHeating,
		formed: climate,
		climate,
		habitability: HABITABILITY.get({
			withTrace,
			sizeClass,
			atmosphere: climate.atmosphere,
			hydrosphereCode: climate.hydrosphereCode,
			temperatureMeanK: climate.temperatureEstimate.mean,
			temperatureHighK: climate.temperatureEstimate.high,
			temperatureLowK: climate.temperatureEstimate.low,
			gravityG: ORBIT_BODY.computeGravityG({
				massKg: moon.massKg,
				diameterKm: moon.diameterKm,
			}),
			tideLockedToStar: moon.tideLock?.type === "solar",
			seismologyTotal: totalHeating,
			surfaceTidesHeating,
			asteroidImpacts: moon.asteroidImpacts,
		}),
	}
}

function settleSystem({
	bodies,
	withTrace,
	...context
}: SettleSystemInput): SettledBody[] {
	return bodies.map((body) => {
		const deviation = TEMPERATURE.estimateDeviationFromOrbitalDistance({
			orbitalDistanceAU: body.orbitalDistanceAU,
			luminositySol: context.starLuminositySol,
		})
		return {
			body,
			settled: settleBody({ body, deviation, context, withTrace }),
			moons: body.moons.map((moon) =>
				settleMoon({ parent: body, moon, deviation, context, withTrace }),
			),
		}
	})
}

function describeSeismology(settled: SettledWorld): SeismologyProfile {
	return {
		residualHeating: settled.residualHeating,
		tidalHeating: settled.tidalHeating,
		surfaceTidesHeating: settled.surfaceTidesHeating,
		totalHeating: settled.totalHeating,
		regime: RECLASSIFY.describeRegime(settled.totalHeating),
	}
}

function describeCloudCover({
	landCoverage,
	climate,
}: DescribeCloudCoverInput): CloudCoverProfile {
	return CLOUD_COVER.compute({
		waterFraction: 1 - landCoverage,
		temperatureMeanK: climate.temperatureEstimate.mean,
		atmosphereType: climate.atmosphere?.type,
		pressureBar: climate.atmosphere?.pressureBar,
	})
}

function describeBody({
	body,
	settled,
	moons,
	starAgeGyr,
	starLuminositySol,
}: DescribeBodyInput): SystemBody {
	if (!settled) {
		return {
			...body,
			seismology: {
				residualHeating: 0,
				tidalHeating: 0,
				surfaceTidesHeating: 0,
				totalHeating: 0,
				regime: "dead",
			},
			moons,
		}
	}
	const { reclassified, formed, climate } = settled
	const density = reclassified ? reclassified.density : body.density
	const formedCloudCover = describeCloudCover({
		landCoverage: body.landCoverage,
		climate: formed,
	})
	return {
		...body,
		hydrosphereCode: climate.hydrosphereCode,
		hydrosphere: climate.hydrosphere ?? body.hydrosphere,
		atmosphere: climate.atmosphere ?? null,
		seismology: describeSeismology(settled),
		temperatureEstimate: climate.temperatureEstimate,
		biosphere: climate.biosphere,
		habitability: settled.habitability,
		magneticField: MAGNETIC_FIELD.compute({
			densityDescription: density?.description,
			densityEarthRelative: density?.earthRelative,
			massKg: body.massKg,
			siderealDayHours: body.siderealDayHours,
			starAgeGyr,
		}),
		cloudCover: reclassified
			? describeCloudCover({
					landCoverage: reclassified.landCoverage,
					climate,
				})
			: formedCloudCover,
		light: LIGHT.computeLightProfile({
			luminositySol: starLuminositySol,
			orbitalDistanceAU: body.orbitalDistanceAU,
			cloudCoverFraction: formedCloudCover.coverFraction,
		}),
		weather: WEATHER.computeProfile({
			pressureBar: formed.atmosphere?.pressureBar ?? 0,
			siderealDayHours: body.siderealDayHours,
			axialTiltDeg: body.axialTiltDeg,
			orbitalPeriodDays: body.orbitalPeriodDays,
			eccentricity: body.eccentricity,
			diameterKm: body.diameterKm,
			group: body.group,
			orbitalDistanceAU: body.orbitalDistanceAU,
			luminositySol: starLuminositySol,
			totalHeating: settled.totalHeating,
		}),
		texturePath: authoredSolPath(body.texturePath),
		cloudsTexturePath: authoredSolPath(body.cloudsTexturePath),
		...(reclassified && {
			classification: settled.classification,
			density: reclassified.density,
			subtype: reclassified.subtype,
			composition: reclassified.composition,
			chemistry: reclassified.chemistry,
			landCoverage: reclassified.landCoverage,
			greenhouseFactor: reclassified.greenhouseFactor,
		}),
		moons,
	}
}

function describeMoon({
	parent,
	moon,
	settled,
	starAgeGyr,
	starLuminositySol,
}: DescribeMoonInput): MoonBody {
	const { reclassified, climate } = settled
	const group =
		moon.group ?? ENVIRONMENT.classifyGroup({ sizeClass: moon.sizeClass ?? 0 })
	const density = reclassified?.density ?? moon.density
	const landCoverage = reclassified?.landCoverage ?? moon.landCoverage
	const cloudCover = describeCloudCover({ landCoverage, climate })
	return {
		...moon,
		group,
		classification: settled.classification,
		density,
		subtype: reclassified?.subtype ?? moon.subtype,
		composition: reclassified?.composition ?? moon.composition,
		chemistry: reclassified?.chemistry ?? moon.chemistry,
		hydrosphereCode: climate.hydrosphereCode,
		hydrosphere: climate.hydrosphere,
		landCoverage,
		atmosphere: climate.atmosphere,
		greenhouseFactor: reclassified?.greenhouseFactor ?? moon.greenhouseFactor,
		seismology: describeSeismology(settled),
		temperatureEstimate: climate.temperatureEstimate,
		biosphere: climate.biosphere,
		habitability: settled.habitability,
		magneticField: MAGNETIC_FIELD.compute({
			densityDescription: density?.description,
			densityEarthRelative: density?.earthRelative,
			massKg: moon.massKg,
			siderealDayHours: moon.siderealDayHours,
			starAgeGyr,
		}),
		cloudCover,
		// A moon shares its parent planet's star-orbit rather than having its own,
		// so its light and its season-driving year come from the parent.
		light: LIGHT.computeLightProfile({
			luminositySol: starLuminositySol,
			orbitalDistanceAU: parent.orbitalDistanceAU,
			cloudCoverFraction: cloudCover.coverFraction,
		}),
		weather: WEATHER.computeProfile({
			pressureBar: climate.atmosphere?.pressureBar ?? 0,
			siderealDayHours: moon.siderealDayHours,
			axialTiltDeg: moon.axialTiltDeg,
			orbitalPeriodDays: parent.orbitalPeriodDays,
			eccentricity: parent.eccentricity,
			diameterKm: moon.diameterKm,
			group,
			orbitalDistanceAU: parent.orbitalDistanceAU,
			luminositySol: starLuminositySol,
			totalHeating: settled.totalHeating,
		}),
		texturePath: authoredSolPath(moon.texturePath),
		cloudsTexturePath: authoredSolPath(moon.cloudsTexturePath),
	}
}

function applySystemSeismology(params: SystemSeismologyInput): SystemBody[] {
	const { starAgeGyr, starLuminositySol } = params
	const bodies = settleSystem({ ...params, withTrace: true }).map(
		({ body, settled, moons }) =>
			describeBody({
				body,
				settled,
				moons: moons.map((settledMoon, index) =>
					describeMoon({
						parent: body,
						moon: body.moons[index]!,
						settled: settledMoon,
						starAgeGyr,
						starLuminositySol,
					}),
				),
				starAgeGyr,
				starLuminositySol,
			}),
	)
	return TECTONIC_TYPE.assign({ bodies, starAgeGyr })
}

export const SEISMOLOGY = {
	assignTectonicTypes: TECTONIC_TYPE.assign,
	applySystemSeismology,
	settleBody,
	settleSystem,
	computeMoonTidalHeatingRaw: HEATING.computeMoonTidalHeatingRaw,
	MAX_SAFE_MOON_TIDAL_HEATING: HEATING.MAX_SAFE_MOON_TIDAL_HEATING,
}
