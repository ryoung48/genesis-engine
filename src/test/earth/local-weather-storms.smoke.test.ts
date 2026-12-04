import { expect, it } from "vitest"
import { WEATHER_STORMS } from "@/model/climate/weather/local/storms"
import type { WeatherStormTableParams } from "@/model/climate/weather/local/storms/types"

const POINTS = 20000
const RADIUS_KM = 6371
const GRAVITY = 9.80665
const EARTH_OMEGA = 7.2921e-5
const R_D = 287
const C_P = 1004
const C_E = 0.215
const DEG = Math.PI / 180

const r_xyz = new Float32Array(3 * POINTS)
for (let i = 0; i < POINTS; i++) {
	const z = 1 - (2 * (i + 0.5)) / POINTS
	const ring = Math.sqrt(1 - z * z)
	const angle = i * Math.PI * (3 - Math.sqrt(5))
	r_xyz.set([ring * Math.cos(angle), ring * Math.sin(angle), z], 3 * i)
}
const mesh = { numRegions: POINTS, r_xyz }
const flat = new Float32Array(POINTS)

function monthly(temperature: (r: number) => number): Float32Array {
	const values = new Float32Array(12 * POINTS)
	for (let r = 0; r < POINTS; r++) {
		const value = temperature(r)
		for (let m = 0; m < 12; m++) values[m * POINTS + r] = value
	}
	return values
}

const colatitude = (r: number) =>
	Math.acos(Math.max(-1, Math.min(1, r_xyz[3 * r + 2]))) / DEG
const linear = monthly((r) => -20 + 0.5 * colatitude(r))
const SLOPE_K_PER_M = 0.5 / (DEG * RADIUS_KM * 1000)

function rotating(
	params: Partial<WeatherStormTableParams>,
): WeatherStormTableParams {
	return {
		mesh,
		temperatureC: linear,
		elevationKm: flat,
		radiusKm: RADIUS_KM,
		gravityMs2: GRAVITY,
		lapseKPerKm: 6.5,
		orbit: { rotationRateRadS: EARTH_OMEGA, locked: null },
		...params,
	}
}

function at(colatitudeDeg: number): [number, number, number] {
	return [Math.sin(colatitudeDeg * DEG), 0, Math.cos(colatitudeDeg * DEG)]
}

function stratification(temperatureC: number): number {
	const lapseShare = (6.5e-3 * C_P) / GRAVITY
	return R_D * Math.sqrt(((temperatureC + 273.15) * (1 - lapseShare)) / C_P)
}

function criticality(colatitudeDeg: number): number {
	const nh = stratification(-20 + 0.5 * colatitudeDeg)
	return Math.min(
		1,
		(R_D * SLOPE_K_PER_M * RADIUS_KM * 1000) /
			(Math.tan(colatitudeDeg * DEG) * nh * nh),
	)
}

it("halves the eddy wind at 45 degrees when the rotation doubles", () => {
	const earth = WEATHER_STORMS.table(rotating({}))
	const fast = WEATHER_STORMS.table(
		rotating({ orbit: { rotationRateRadS: 2 * EARTH_OMEGA, locked: null } }),
	)
	const wind = (table: typeof earth) =>
		WEATHER_STORMS.eddyWind({ table, xyz: at(45), month: 0 })
	const f = 2 * EARTH_OMEGA * Math.sin(45 * DEG)
	expect(wind(earth)).toBeCloseTo((C_E * R_D * SLOPE_K_PER_M) / f, 2)
	expect(wind(fast) / wind(earth)).toBeCloseTo(0.5, 3)
})

it("stays finite without rotation, capped by the planet radius", () => {
	const table = WEATHER_STORMS.table(
		rotating({ orbit: { rotationRateRadS: 0, locked: null } }),
	)
	const wind = WEATHER_STORMS.eddyWind({ table, xyz: at(60), month: 0 })
	const nh = stratification(-20 + 0.5 * 60)
	expect(Number.isFinite(wind)).toBe(true)
	expect(
		wind /
			(((C_E * R_D * SLOPE_K_PER_M * RADIUS_KM * 1000) / nh) * criticality(60)),
	).toBeCloseTo(1, 2)
	for (const value of table.eddyWindMs)
		expect(Number.isFinite(value)).toBe(true)
})

it("uses the equatorial deformation floor near the equator", () => {
	const table = WEATHER_STORMS.table(rotating({}))
	const wind = WEATHER_STORMS.eddyWind({ table, xyz: at(89), month: 0 })
	const nh = stratification(-20 + 0.5 * 89)
	const floor = Math.sqrt(((2 * EARTH_OMEGA) / (RADIUS_KM * 1000)) * nh)
	expect(
		wind / (((C_E * R_D * SLOPE_K_PER_M) / floor) * criticality(89)),
	).toBeCloseTo(1, 2)
})

it("suppresses eddies where the shear is below the beta criterion", () => {
	const table = WEATHER_STORMS.table(rotating({}))
	const wind = (colatitudeDeg: number) =>
		WEATHER_STORMS.eddyWind({ table, xyz: at(colatitudeDeg), month: 0 })
	expect(criticality(45)).toBe(1)
	expect(criticality(75)).toBeLessThan(0.5)
	const nh = stratification(-20 + 0.5 * 75)
	const coriolis = Math.max(
		2 * EARTH_OMEGA * Math.cos(75 * DEG),
		Math.sqrt(((2 * EARTH_OMEGA) / (RADIUS_KM * 1000)) * nh),
	)
	expect(
		wind(75) / ((C_E * R_D * SLOPE_K_PER_M * criticality(75)) / coriolis),
	).toBeCloseTo(1, 2)
})

it("sees no gradient across a high ice plateau at sea-level-equivalent temperature", () => {
	const plateau = new Float32Array(POINTS)
	for (let r = 0; r < POINTS; r++) if (colatitude(r) < 30) plateau[r] = 3
	const table = WEATHER_STORMS.table(
		rotating({
			temperatureC: monthly((r) => 10 - 6.5 * plateau[r]),
			elevationKm: plateau,
		}),
	)
	for (const value of table.eddyWindMs) expect(value).toBeLessThan(1e-3)
})

it("organises a locked world around its substellar point", () => {
	const substellar = (r: number) =>
		Math.acos(Math.max(-1, Math.min(1, r_xyz[3 * r]))) / DEG
	const table = WEATHER_STORMS.table(
		rotating({
			temperatureC: monthly(
				(r) => -120 + 150 * Math.max(0, Math.cos(substellar(r) * DEG)) ** 0.25,
			),
			orbit: {
				rotationRateRadS: (2 * Math.PI) / 3.156e7,
				locked: {
					substellarLon: 0,
					libration: new Array(12).fill(0),
					declination: new Array(12).fill(0),
					flux: new Array(12).fill(1),
				},
			},
		}),
	)
	const wind = (xyz: [number, number, number]) =>
		WEATHER_STORMS.eddyWind({ table, xyz, month: 0 })
	const along = (angleDeg: number): [number, number, number] => [
		Math.cos(angleDeg * DEG),
		Math.sin(angleDeg * DEG),
		0,
	]
	const ring = (ringDeg: number): [number, number, number] => [
		Math.cos(60 * DEG),
		Math.sin(60 * DEG) * Math.cos(ringDeg * DEG),
		Math.sin(60 * DEG) * Math.sin(ringDeg * DEG),
	]
	expect(wind(ring(0))).toBeCloseTo(wind(ring(90)), 6)
	expect(wind(along(90))).toBeGreaterThan(wind(along(30)))
	expect(wind(along(90))).toBeGreaterThan(wind(along(150)))
})
