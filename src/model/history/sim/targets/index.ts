import type {
	ContactShareParams,
	InterpolateParams,
	InterpolateRowsParams,
	SizeBucketParams,
	TargetProfile,
	TargetProfileParams,
} from "@/model/history/sim/targets/types"

const BUCKET_UPPER_BOUNDS = [1, 4, 9, 24, 49, 100, Number.POSITIVE_INFINITY]

const STATE_HELD_YEARS = [0, 199, 633, 834, 1047]
const STATE_HELD_PERCENT = [46.35, 60, 71, 79, 95]

const CONNECTED_HELD_SHARE = 0.947
const ISOLATED_HELD_SHARE = 0.28
const CONTACT_MATURITY_YEARS = 1200

const SIZE_YEARS = [0, 199, 633, 733, 834, 1047]
const SIZE_PERCENT = [
	[1.44, 9.14, 12.25, 18.53, 21.9, 23.32, 13.42],
	[3.0, 18.14, 10.84, 12.4, 7.06, 8.97, 39.59],
	[2.94, 8.85, 10.99, 24.79, 12.54, 15.66, 24.24],
	[2.05, 5.91, 8.23, 17.9, 12.78, 7.27, 45.85],
	[1.62, 4.49, 7.18, 12.18, 10.35, 9.46, 54.71],
	[0.41, 1.1, 1.14, 4.99, 4.22, 11.37, 76.76],
]

const CEILING_YEARS = [199, 834]
const CEILING_PROVINCES = [809, 1870, 2014]

// Non-desolate provinces of the 204,000-point verification world (seed 14963991).
const REFERENCE_HABITABLE_PROVINCES = 10974

function interpolate({ years, values, year }: InterpolateParams): number {
	if (year <= years[0]) return values[0]
	const last = years.length - 1
	if (year >= years[last]) return values[last]
	let i = 0
	while (year > years[i + 1]) i++
	const f = (year - years[i]) / (years[i + 1] - years[i])
	return (1 - f) * values[i] + f * values[i + 1]
}

function interpolateRows({
	years,
	rows,
	year,
}: InterpolateRowsParams): number[] {
	return rows[0].map((_, b) =>
		interpolate({ years, values: rows.map((row) => row[b]), year }),
	)
}

function ceilingAt(year: number): number {
	let tier = 0
	while (tier < CEILING_YEARS.length && year >= CEILING_YEARS[tier]) tier++
	return CEILING_PROVINCES[tier]
}

function at({
	elapsedYears,
	habitableProvinces,
}: TargetProfileParams): TargetProfile {
	const percent = interpolateRows({
		years: SIZE_YEARS,
		rows: SIZE_PERCENT,
		year: elapsedYears,
	})
	const total = percent.reduce((sum, value) => sum + value, 0)
	return {
		stateHeld:
			interpolate({
				years: STATE_HELD_YEARS,
				values: STATE_HELD_PERCENT,
				year: elapsedYears,
			}) / 100,
		sizeShares: percent.map((value) => value / total),
		ceiling: Math.max(
			1,
			Math.round(
				(ceilingAt(elapsedYears) * habitableProvinces) /
					REFERENCE_HABITABLE_PROVINCES,
			),
		),
	}
}

function contactShare({ years }: ContactShareParams): number {
	return (
		ISOLATED_HELD_SHARE +
		(CONNECTED_HELD_SHARE - ISOLATED_HELD_SHARE) *
			(1 - Math.exp(-Math.max(0, years) / CONTACT_MATURITY_YEARS))
	)
}

function bucketOf({ size }: SizeBucketParams): number {
	let bucket = 0
	while (size > BUCKET_UPPER_BOUNDS[bucket]) bucket++
	return bucket
}

export const TARGET_PROFILE = {
	bucketCount: BUCKET_UPPER_BOUNDS.length,
	at,
	bucketOf,
	contactShare,
}
