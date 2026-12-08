import type { TargetProfile } from "@/model/history/sim/nations/calibration/projection/types"
import type {
	LeaderLevelParams,
	SegmentParams,
	YearParams,
} from "@/model/history/sim/nations/calibration/types"
import { MATH } from "@/model/shared/math/core"

const years = [
	-3000, -2000, -1000, -500, 2, 476, 1066, 1500, 1600, 1701, 1914, 2025,
]
const counts = [
	[80, 10, 5, 2, 3, 0, 0],
	[60, 25, 8, 4, 3, 0, 0],
	[35, 40, 15.8, 7, 2, 0.2, 0],
	[28, 42, 18, 8, 3, 0.9, 0.1],
	[58, 166, 94, 45, 13, 5, 4],
	[70, 161, 85, 39, 20, 9, 7],
	[141, 180, 106, 84, 23, 9, 8],
	[191, 216, 108, 102, 25, 14, 8],
	[148, 159, 93, 86, 27, 8, 12],
	[133, 139, 92, 68, 25, 11, 12],
	[52, 54, 23, 41, 15, 21, 28],
	[39, 32, 25, 34, 25, 26, 27],
]
const adTwoMeans = [1, 2.741, 6.2234, 14.0222, 35.1538, 58, 317.25]
const earlyMeans = [1, 2.5, 6, 12, 30, 55, 101]
const means = [
	earlyMeans,
	earlyMeans,
	adTwoMeans,
	adTwoMeans,
	[1, 2.741, 6.2234, 14.0222, 35.1538, 58, 317.25],
	[1, 2.795, 6.3176, 14.6923, 32.2, 63.5556, 190.5714],
	[1, 2.8111, 6.4906, 15.8214, 35.2609, 65.1111, 162.5],
	[1, 2.6667, 6.6204, 15.8137, 32.64, 72.7857, 197.125],
	[1, 2.6792, 6.3763, 15, 34.1111, 65.5, 275.3333],
	[1, 2.6547, 6.413, 14.7059, 34, 70.6364, 374.4167],
	[1, 2.5926, 6.3043, 15.4634, 35.7333, 68.7143, 347.9643],
	[1, 2.5312, 6.4, 15.4706, 35.84, 71.2692, 349.5185],
]
const START_YEAR = -79999
const CALIBRATION_YEARS = {
	domain: [0.5, 1.4, 2, 2.5, 2.855, 3.15, 3.296, 4.1, 4.404, 4.662, 6.19, 7.8],
	range: [
		-10000, -3000, -1000, 2, 476, 867, 1066, 1500, 1600, 1701, 1914, 2025,
	],
}

function calibrationYear({ leaderLevel }: LeaderLevelParams): number {
	return Math.round(MATH.piecewise({ ...CALIBRATION_YEARS, x: leaderLevel }))
}

function segment({ axis, year }: SegmentParams): { i: number; f: number } {
	let i = 0
	while (i < axis.length - 2 && year > axis[i + 1]) i++
	return {
		i,
		f: Math.max(0, (year - axis[i]) / (axis[i + 1] - axis[i])),
	}
}

function profile({ year }: YearParams): TargetProfile {
	if (!Number.isInteger(year) || year < START_YEAR || year > 2025)
		throw new Error("Distribution year outside 80000 BCE–2025")
	const { i, f } = segment({ axis: years, year })
	const totalA = counts[i].reduce((a, b) => a + b, 0)
	const totalB = counts[i + 1].reduce((a, b) => a + b, 0)
	return {
		year,
		ceiling:
			year < 476
				? 500
				: year < 1066
					? 809
					: year < 1701
						? 1870
						: year < 1914
							? 2014
							: 2189,
		shares: counts[i].map(
			(n, b) => ((1 - f) * n) / totalA + (f * counts[i + 1][b]) / totalB,
		),
		means: means[i].map((m, b) => (1 - f) * m + f * means[i + 1][b]),
	}
}

export const DISTRIBUTION_TARGETS = { profile, calibrationYear }
