import type {
	SaturateDarkenParams,
	TimezoneColorParams,
} from "@/model/society/timezone/palette/types"

const STRIPE_PERIOD_DEG = 1.5

const BAND_WATER: readonly [number, number, number][] = [
	[0.635, 0.718, 0.725],
	[0.792, 0.82, 0.553],
	[0.902, 0.788, 0.549],
	[0.886, 0.659, 0.506],
]

function saturateDarken({
	color: [r, g, b],
	sat,
	dark,
}: SaturateDarkenParams): [number, number, number] {
	const luma = 0.299 * r + 0.587 * g + 0.114 * b
	const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
	return [
		clamp01((luma + (r - luma) * sat) * dark),
		clamp01((luma + (g - luma) * sat) * dark),
		clamp01((luma + (b - luma) * sat) * dark),
	]
}

const BAND_LAND: readonly [number, number, number][] = BAND_WATER.map((color) =>
	saturateDarken({ color, sat: 1.9, dark: 0.88 }),
)

function bandHour({
	minutes,
	lonDeg,
	latDeg,
}: Omit<TimezoneColorParams, "land">): number {
	if (minutes % 60 === 0) return minutes / 60
	const stripe = Math.floor((lonDeg + latDeg) / STRIPE_PERIOD_DEG) & 1
	return Math.floor(minutes / 60) + stripe
}

function color(params: TimezoneColorParams): [number, number, number] {
	const table = params.land ? BAND_LAND : BAND_WATER
	return table[(((bandHour(params) % 4) + 4) % 4) as 0 | 1 | 2 | 3]
}

export const TIMEZONE_PALETTE = { color }
