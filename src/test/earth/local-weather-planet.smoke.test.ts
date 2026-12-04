import { expect, it } from "vitest"
import { WEATHER_CLOCK } from "@/model/climate/weather/local/clock"
import { WEATHER_DECISION } from "@/model/climate/weather/local/decision"
import type { WeatherDecisionInputs } from "@/model/climate/weather/local/decision/types"
import { WEATHER_FIELDS } from "@/model/climate/weather/local/fields"
import { WEATHER_PLANET } from "@/model/climate/weather/local/planet"
import type { GenesisParams } from "@/model/pipelines/types"
import { WEATHER_FIXTURE } from "@/test/earth/fixtures/local-weather"

const planet = (params: Partial<GenesisParams>) => {
	const world = { ...WEATHER_FIXTURE.params, ...params }
	return WEATHER_PLANET.build({
		orbit: WEATHER_CLOCK.orbit(world),
		radiusKm: world.planetRadiusKm,
		gravityMs2: 9.80665 * (world.planetRadiusKm / 6371),
	})
}

it("leaves Earth's weather constants unchanged", () => {
	const earth = planet({})
	expect(earth.gravityScale).toBeCloseTo(1, 12)
	expect(earth.systemScale).toBeCloseTo(1, 12)
	expect(earth.lapseKPerKm).toBeCloseTo(6.5, 12)
	expect(earth.liftFactor).toBeCloseTo(1, 2)
	expect(earth.thunderstormDewPointC).toBeCloseTo(12.78, 1)
	expect(
		WEATHER_FIELDS.systemKm({ systemScale: earth.systemScale }),
	).toBeCloseTo(600, 9)
})

it("scales weather systems inversely with rotation, capped by the planet", () => {
	expect(planet({ hoursPerDay: 6 }).systemScale).toBeLessThan(0.3)
	const slow = planet({ hoursPerDay: 96 }).systemScale
	expect(slow).toBeGreaterThan(3)
	const stopped = planet({ hoursPerDay: 1e6 }).systemScale
	expect(stopped * 600).toBeLessThanOrEqual(6371 + 1e-6)
	expect(planet({ hoursPerDay: 2e6 }).systemScale).toBeCloseTo(stopped, 6)
})

it("raises lifting thresholds in thin air and lowers the thunderstorm floor", () => {
	const thin = planet({ pressure: 0.25 })
	const thick = planet({ pressure: 4 })
	expect(thin.liftFactor).toBeCloseTo(2 * planet({}).liftFactor, 6)
	expect(thick.liftFactor).toBeLessThan(1)
	expect(thin.thunderstormDewPointC).toBeLessThan(0)
	expect(thick.thunderstormDewPointC).toBeGreaterThan(25)
	expect(planet({ planetRadiusKm: 12742 }).lapseKPerKm).toBeCloseTo(13, 9)
})

it("applies the planet to sand lifting, blowing snow and the thunderstorm gate", () => {
	const base: WeatherDecisionInputs = {
		rainChance: 0.05,
		meanRateMmH: 0.1,
		cloudMean: null,
		temperatureC: 30,
		monthlyTemperatureC: 30,
		dewPointC: 5,
		surfaceC: 30,
		clearSurfaceC: 30,
		windSpeedMs: 10,
		gustMs: 16,
		daylight: true,
		solarElevationDeg: 60,
		particleSource: "sand",
		aridity: 0.1,
		convectiveBias: 0,
		land: true,
		stormTrack: 1,
		severeRisk: 0,
		pressureTendencyHpa: 0,
		upslopeRiseM: 0,
		planet: planet({}),
	}
	const windyKinds = (input: Partial<WeatherDecisionInputs>) =>
		WEATHER_DECISION.prepare({ ...base, ...input })
			.branches.filter((b) => b.system === "windy")
			.flatMap((b) => b.outcomes.map((o) => o.kind))
	expect(windyKinds({})).toContain("sand storm")
	expect(windyKinds({ planet: planet({ pressure: 0.25 }) })).not.toContain(
		"sand storm",
	)
	const cold: Partial<WeatherDecisionInputs> = {
		temperatureC: -10,
		monthlyTemperatureC: -10,
		dewPointC: -12,
		windSpeedMs: 14,
		particleSource: null,
	}
	expect(windyKinds(cold)).toContain("blizzard")
	expect(
		windyKinds({ ...cold, planet: planet({ pressure: 0.25 }) }),
	).not.toContain("blizzard")
	const storm = (input: Partial<WeatherDecisionInputs>) =>
		WEATHER_DECISION.prepare({
			...base,
			rainChance: 0.5,
			temperatureC: 15,
			monthlyTemperatureC: 15,
			dewPointC: 10,
			windSpeedMs: 4,
			gustMs: 6,
			particleSource: null,
			...input,
		}).branches[0].outcomes.some((o) => o.kind === "thunderstorm")
	expect(storm({})).toBe(false)
	expect(storm({ planet: planet({ pressure: 0.5 }) })).toBe(true)
})
