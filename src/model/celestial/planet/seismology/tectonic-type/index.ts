import { ORBIT_BODY } from "@/model/celestial/orbit-body"
import type { TectonicType } from "@/model/celestial/orbit-body/types"
import type {
	AssignTectonicTypesInput,
	PlanetTectonicTypeInput,
	RollTectonicTypeInput,
	TectonicSetting,
	TectonicSettingInput,
} from "@/model/celestial/planet/seismology/tectonic-type/types"
import type { SystemBody } from "@/model/celestial/system/types"
import { RNG, type WeightedValue } from "@/model/shared/random/rng"

// The rules, their sources and which of them are judgment calls are in
// docs/celestial/tectonic-types.md.
const FORMING_UNTIL_GYR = 0.5
const HOT_INTERIOR_UNTIL_GYR = 1.5
const EARLY_PLATES_UNTIL_GYR = 3.7
const LIQUID_WATER_K = { min: 273.15, max: 373.15 }
const WEAK_CRUST_K = 600
const WEAK_CRUST_GRAVITY_G = 1.5

const OPTIONS: Record<TectonicSetting, readonly WeightedValue<TectonicType>[]> =
	{
		cooled: [{ v: "stagnantLid", w: 1 }],
		warmIce: [{ v: "squishyLid", w: 1 }],
		forming: [{ v: "young", w: 1 }],
		overheated: [{ v: "heatPipe", w: 1 }],
		smallActive: [
			{ v: "dripPlume", w: 4 },
			{ v: "heatPipe", w: 3 },
			{ v: "squishyLid", w: 3 },
		],
		fadingWet: [
			{ v: "sluggishLid", w: 3 },
			{ v: "ridgeOnly", w: 3 },
			{ v: "stagnantLid", w: 3 },
			{ v: "episodicLid", w: 1 },
		],
		fadingDry: [
			{ v: "stagnantLid", w: 5 },
			{ v: "dripPlume", w: 3 },
			{ v: "squishyLid", w: 1 },
			{ v: "episodicLid", w: 1 },
		],
		hotInterior: [
			{ v: "heatPipe", w: 4 },
			{ v: "squishyLid", w: 3 },
			{ v: "deformableLid", w: 2 },
			{ v: "dripPlume", w: 1 },
		],
		weakCrust: [
			{ v: "deformableLid", w: 5 },
			{ v: "squishyLid", w: 3 },
			{ v: "distributed", w: 2 },
		],
		wetEarly: [
			{ v: "earlyPlates", w: 4 },
			{ v: "episodicLid", w: 3 },
			{ v: "sluggishLid", w: 2 },
			{ v: "squishyLid", w: 1 },
		],
		wetMature: [
			{ v: "mature", w: 5 },
			{ v: "sluggishLid", w: 2 },
			{ v: "episodicLid", w: 1 },
			{ v: "distributed", w: 1 },
			{ v: "dripPlume", w: 1 },
		],
		dry: [
			{ v: "dripPlume", w: 3 },
			{ v: "squishyLid", w: 3 },
			{ v: "episodicLid", w: 2 },
			{ v: "deformableLid", w: 1 },
			{ v: "distributed", w: 1 },
		],
	}

function settingFor({
	body,
	starAgeGyr,
}: TectonicSettingInput): TectonicSetting | null {
	const { group, classification, seismology } = body
	if (group !== "dwarf" && group !== "terrestrial") return null
	if (!seismology) return null
	const { regime } = seismology
	if (regime === "dead") return "cooled"
	if (classification === "snowball" || body.composition === "ice")
		return regime === "low" ? "cooled" : "warmIce"
	if (
		starAgeGyr < FORMING_UNTIL_GYR ||
		classification === "proto-dwarf" ||
		classification === "proto-terrestrial"
	)
		return "forming"
	if (regime === "extreme") return "overheated"
	if (group === "dwarf") return regime === "low" ? "cooled" : "smallActive"

	const meanK = body.temperatureEstimate?.mean ?? 0
	const wet =
		(body.hydrosphereCode ?? 0) > 0 &&
		meanK > LIQUID_WATER_K.min &&
		meanK < LIQUID_WATER_K.max
	if (regime === "low") return wet ? "fadingWet" : "fadingDry"
	if (starAgeGyr < HOT_INTERIOR_UNTIL_GYR) return "hotInterior"
	if (
		meanK >= WEAK_CRUST_K ||
		ORBIT_BODY.computeGravityG(body) >= WEAK_CRUST_GRAVITY_G
	)
		return "weakCrust"
	if (!wet) return "dry"
	return starAgeGyr < EARLY_PLATES_UNTIL_GYR ? "wetEarly" : "wetMature"
}

function roll({
	rollSeed,
	...input
}: RollTectonicTypeInput): TectonicType | undefined {
	const setting = settingFor(input)
	if (!setting) return undefined
	return RNG.createStringRng({
		seed: `tectonic-type:${rollSeed}`,
	}).weightedChoice(OPTIONS[setting])
}

function rollForPlanet({
	body,
	starAgeGyr,
}: PlanetTectonicTypeInput): TectonicType | undefined {
	if (body.isMainWorld) return "mature"
	return roll({
		body,
		starAgeGyr,
		rollSeed: `${body.idx}:${body.orbitalDistanceAU}:${body.diameterKm}`,
	})
}

function assign({
	bodies,
	starAgeGyr,
}: AssignTectonicTypesInput): SystemBody[] {
	return bodies.map((body) => ({
		...body,
		tectonicType: body.tectonicType ?? rollForPlanet({ body, starAgeGyr }),
		moons: body.moons.map((moon) => ({
			...moon,
			tectonicType:
				moon.tectonicType ??
				roll({
					body: moon,
					starAgeGyr,
					rollSeed: `${body.idx}:${moon.idx}:${body.orbitalDistanceAU}:${moon.diameterKm}`,
				}),
		})),
	}))
}

export const TECTONIC_TYPE = {
	assign,
}
