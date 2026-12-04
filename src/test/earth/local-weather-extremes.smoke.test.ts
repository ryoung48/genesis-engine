import { expect, it } from "vitest"
import { WEATHER_CLOCK } from "@/model/climate/weather/local/clock"
import { WEATHER_DECISION } from "@/model/climate/weather/local/decision"
import type { WeatherDecisionInputs } from "@/model/climate/weather/local/decision/types"
import { WEATHER_INPUTS } from "@/model/climate/weather/local/inputs"
import { WEATHER_REGION } from "@/model/climate/weather/local/region"
import { WEATHER_FIXTURE } from "@/test/earth/fixtures/local-weather"

const hours = (count: number) => {
	const start = WEATHER_FIXTURE.instant()
	return Array.from({ length: count }, (_, hour) =>
		WEATHER_CLOCK.shift({ instant: start, deltaSeconds: hour * 3600 }),
	)
}

it("bands rain at or above 50 mm/h as torrential", () => {
	const band = (kind: "heavy rain" | "rain showers", rateMmH: number) =>
		WEATHER_DECISION.band({ kind, rateMmH, stratiform: false })
	expect(band("heavy rain", 49)).toBe("heavy rain")
	expect(band("heavy rain", 50)).toBe("torrential rain")
	expect(band("rain showers", 60)).toBe("torrential rain")
})

it("keeps scaling the wet-hour intensity with temperature above 31°C", () => {
	const input: WeatherDecisionInputs = {
		rainChance: 0.5,
		meanRateMmH: 0.5,
		cloudMean: null,
		temperatureC: 30,
		monthlyTemperatureC: 32,
		dewPointC: 25,
		surfaceC: 30,
		clearSurfaceC: 30,
		windSpeedMs: 4,
		gustMs: 6,
		daylight: true,
		solarElevationDeg: 60,
		particleSource: null,
		aridity: 0.5,
		convectiveBias: 0,
		land: true,
		stormTrack: 1,
		severeRisk: 0,
		pressureTendencyHpa: 0,
		upslopeRiseM: 0,
		planet: WEATHER_FIXTURE.planet(),
	}
	const rate = (monthlyTemperatureC: number) =>
		WEATHER_DECISION.prepare({ ...input, monthlyTemperatureC }).wetRateMmH
	expect(rate(45) / rate(32)).toBeCloseTo(1.065 ** 13, 6)
})

it("labels cyclones beyond the 40°C potential intensity as hypercanes", () => {
	const ceiling = (seaC: number, pressureScale = 1) =>
		WEATHER_INPUTS.cycloneCeiling({ seaC, pressureScale })
	expect(ceiling(28)).toBeCloseTo(47.5, 9)
	expect(ceiling(40)).toBeGreaterThan(70)
	expect(ceiling(28, 0.5)).toBeGreaterThan(ceiling(28))
	const context = WEATHER_FIXTURE.context()
	const baseline = {
		...context.provinces[0].baselines[0],
		temperature: new Float32Array(12).fill(48),
		dewPoint: new Float32Array(12).fill(40),
		rain: new Float32Array(12).fill(300),
		cycloneRisk: 1,
		isLand: false,
	}
	const labels = new Map<string, number>()
	for (const instant of hours(24 * 400)) {
		const values = WEATHER_REGION.sample({ context, baseline, instant })!
		const kind = values.dominant!
		if (
			kind !== "tropical storm" &&
			kind !== "hurricane" &&
			kind !== "hypercane"
		)
			continue
		labels.set(kind, (labels.get(kind) ?? 0) + 1)
		expect(values.windSpeedMs >= ceiling(40)).toBe(kind === "hypercane")
	}
	expect(labels.get("hypercane") ?? 0).toBeGreaterThan(0)
})

it("drains katabatic gales downslope from ice at night only", () => {
	const context = WEATHER_FIXTURE.context()
	const baseline = {
		...context.provinces[0].baselines[0],
		temperature: new Float32Array(12).fill(2),
		dewPoint: new Float32Array(12).fill(-10),
		rain: new Float32Array(12).fill(0),
		katabaticDrive: new Float32Array(12).fill(0.05),
		katabaticTowardRad: new Float32Array(12).fill(0),
	}
	let gales = 0
	for (const instant of hours(24 * 30)) {
		const values = WEATHER_REGION.sample({ context, baseline, instant })!
		if (values.daylight) {
			expect(values.dominant).not.toBe("katabatic gale")
			continue
		}
		expect(values.windSpeedMs).toBeGreaterThanOrEqual(
			90 * Math.sqrt(0.05) - 1e-6,
		)
		if (values.dominant === "katabatic gale") {
			gales++
			expect(values.windDirectionDeg).toBeCloseTo(180, 6)
		}
	}
	expect(gales).toBeGreaterThan(0)
	const flat = { ...baseline, katabaticDrive: new Float32Array(12) }
	for (const instant of hours(24 * 10))
		expect(
			WEATHER_REGION.sample({ context, baseline: flat, instant })!.dominant,
		).not.toBe("katabatic gale")
})

it("holds a locked world's convection at its substellar point", () => {
	const context = WEATHER_FIXTURE.context()
	const instant = WEATHER_CLOCK.resolve({
		params: {
			...WEATHER_FIXTURE.params,
			tideLock: { type: "solar", target: 0 },
		},
		elapsedYears: 0.25,
		manual: null,
	})
	const bias = (xyz: [number, number, number]) => {
		const baseline = context.provinces[0].baselines[0]
		return WEATHER_INPUTS.sample({
			context,
			instant,
			baseline: { ...baseline, location: { ...baseline.location, xyz } },
		}).convectiveBias
	}
	const sun = instant.sun as [number, number, number]
	expect(bias(sun)).toBeCloseTo(0.8, 6)
	expect(bias(sun.map((v) => -v) as [number, number, number])).toBeCloseTo(
		-0.8,
		6,
	)
	const later = WEATHER_CLOCK.shift({ instant, deltaSeconds: 9 * 3600 })
	expect(
		WEATHER_INPUTS.sample({
			context,
			instant: later,
			baseline: {
				...context.provinces[0].baselines[0],
				location: { ...context.provinces[0].baselines[0].location, xyz: sun },
			},
		}).convectiveBias,
	).toBeGreaterThan(0.7)
})
