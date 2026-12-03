import { createHash } from "node:crypto"
import { expect, it } from "vitest"
import { derivedCirculation } from "@/model/climatev2/vendor/circulation.js"
import type { TemperatureStageInput } from "@/model/climatev2/vendor/core.js"
import { LatLonGrid } from "@/model/climatev2/vendor/grid.js"
import { energyBalanceTemperature } from "@/model/climatev2/vendor/temperature.js"

function fingerprints(value: unknown): unknown {
	if (ArrayBuffer.isView(value)) {
		return createHash("sha256")
			.update(new Uint8Array(value.buffer, value.byteOffset, value.byteLength))
			.digest("hex")
	}
	if (Array.isArray(value)) return value.map(fingerprints)
	if (value && typeof value === "object")
		return Object.fromEntries(
			Object.entries(value)
				.filter(
					([key, entry]) =>
						!["ms", "profile"].includes(key) && typeof entry !== "function",
				)
				.map(([key, entry]) => [key, fingerprints(entry)]),
		)
	return value
}

function digest(value: unknown) {
	return createHash("sha256")
		.update(JSON.stringify(fingerprints(value)))
		.digest("hex")
}

it.each([
	{
		name: "Earth day",
		options: {},
		cold: "220597481e04b88708174acd936b5a8a42180f80928db97223fffb1a04d34fac",
		warm: "e16340ccb306064e4d2717344b459f005ef6dd731e7d03caa6868c7d389c76fc",
	},
	{
		name: "long day with high tilt and pressure",
		options: {
			solarDayScale: 8,
			rotationRateRadS: 7.292e-5 / 8,
			tiltDeg: 65,
			pressureScale: 2,
		},
		cold: "b5a57bdcd3386e9d1e162e98fc1d68f966c10d88da692c29d37e03b4635a9814",
		warm: "74d5b65f7d3a8f090dc97fe3b08d825265ce633778ce5b3cdfb138c521b5ecb9",
	},
	{
		name: "solar lock",
		options: {
			locked: {
				substellarLon: 0,
				libration: new Float64Array(12),
				declination: new Float64Array(12),
				flux: new Float64Array(12).fill(1361),
			},
		},
		cold: "16f10f7d9b70d354b021088417c5bfa12259e4aac4c045007898695135dcc9b9",
		warm: "07809e08e24fc5034eb376659c4e7aac5aabb00eae32ba3dd0a17ae6a71d5c2f",
	},
])("preserves original cold and warm outputs: $name", ({
	options,
	cold,
	warm,
}) => {
	const grid = new LatLonGrid(3)
	const landFrac = new Float32Array(grid.size)
	for (let c = 0; c < grid.size; c++) landFrac[c] = c % 7 < 3 ? 1 : 0
	const meanLandKm = Float32Array.from(landFrac, (land, c) =>
		land ? (c % 13) / 5 : NaN,
	)
	const ctx = {
		grid,
		surface: { landFrac, meanLandKm, meanKm: meanLandKm },
		anchorMonths: [0, 2, 4, 6, 8, 10],
		options,
	}
	const input: TemperatureStageInput = {
		ctx,
		winds: null,
		init: null,
		qflux: null,
		rain: null,
		ocean: null,
		clouds: null,
	}
	const initial = energyBalanceTemperature()(input)
	expect(digest(initial)).toBe(cold)
	const winds = derivedCirculation()(ctx, initial)
	const result = energyBalanceTemperature()({
		...input,
		winds,
		init: initial.state,
		rain: new Float32Array(12 * grid.size).fill(80),
	})
	expect(digest(result)).toBe(warm)
	expect(digest(initial)).toBe(cold)
})
