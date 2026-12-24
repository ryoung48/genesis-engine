import type {
	AllowsForagerLandParams,
	ForagerLimitParams,
	ProvinceAreasParams,
} from "@/model/history/sim/forager-limit/types"
import { MATH } from "@/model/shared/math/core"

const FREE_KM2 = 500_000
const FORAGER_PER_AGRARIAN = {
	domain: [4.662, 6.19],
	range: [Math.log10(1.5), 2],
}
const UNLIMITED_LEVEL = 6.19
const DEFAULT_PROVINCE_KM2 = 10_000

function limitKm2({ agrarianKm2, leaderLevel }: ForagerLimitParams): number {
	if (leaderLevel >= UNLIMITED_LEVEL) return Number.POSITIVE_INFINITY
	const ratio =
		10 ** MATH.piecewise({ ...FORAGER_PER_AGRARIAN, x: leaderLevel })
	return Math.max(FREE_KM2, ratio * agrarianKm2)
}

function allows({ foragerKm2, ...realm }: AllowsForagerLandParams): boolean {
	return foragerKm2 <= limitKm2(realm)
}

function provinceAreas({ provinces }: ProvinceAreasParams): Float32Array {
	return (
		provinces.areaKm2 ??
		new Float32Array(provinces.count).fill(DEFAULT_PROVINCE_KM2)
	)
}

export const FORAGER_LIMIT = { allows, limitKm2, provinceAreas }
