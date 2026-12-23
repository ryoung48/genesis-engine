import type {
	ElevDeltaKmParams,
	ElevToHeightKmParams,
	HeightKmToElevParams,
} from "@/model/geography/terrain/height-scale/types"

// The share of the height curve that rises in a straight line from sea level. Without it the lowest tenth of land
// elevation squeezed into the first 3 m, leaving 11 to 14% of land under 10 m where Earth has 2.5%; at 0.05, land under
// 100 m is 17 to 21% of the default worlds against Earth's 17% (WorldClim 2.1 10-minute elevation, Antarctica excluded)
const LOWLAND_SHARE = 0.05

function elevToHeightKm({
	elev,
	maxElevKm,
	maxDepthKm,
}: ElevToHeightKmParams): number {
	if (elev <= 0) return elev * maxDepthKm
	const t = Math.min(elev, 1)
	const t2 = t * t
	return (
		maxElevKm *
		(LOWLAND_SHARE * t + (1 - LOWLAND_SHARE) * t2 * t2 * (5 - 4 * t))
	)
}

function heightKmToElev({
	heightKm,
	maxElevKm,
	maxDepthKm,
}: HeightKmToElevParams): number {
	if (heightKm <= 0) return heightKm / maxDepthKm
	if (maxElevKm <= 0) return 0
	if (heightKm >= maxElevKm) return 1

	let lo = 0
	let hi = 1
	for (let i = 0; i < 24; i++) {
		const mid = (lo + hi) * 0.5
		const midHeight = elevToHeightKm({ elev: mid, maxElevKm, maxDepthKm })
		if (midHeight < heightKm) lo = mid
		else hi = mid
	}
	return (lo + hi) * 0.5
}

function elevDeltaKm({
	elev,
	delta,
	maxElevKm,
	maxDepthKm,
}: ElevDeltaKmParams): number {
	if (!(delta > 0)) return 0
	return (
		elevToHeightKm({ elev, maxElevKm, maxDepthKm }) -
		elevToHeightKm({ elev: Math.max(0, elev - delta), maxElevKm, maxDepthKm })
	)
}

export const HEIGHT_SCALE = { elevToHeightKm, heightKmToElev, elevDeltaKm }
