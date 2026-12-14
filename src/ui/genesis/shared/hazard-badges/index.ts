import { DATE } from "@/model/history/earth/date"
import type {
	HazardBadgeInput,
	HazardYearInput,
} from "@/ui/genesis/shared/hazard-badges/types"
import type { MapBadge } from "@/ui/genesis/shared/map-badges/types"

const RAD_TO_DEG = 180 / Math.PI
const EARTH_PRESENT_YEAR = 2026

function formatYear({ yearsAgo, startYear }: HazardYearInput): string {
	return DATE.formatEu4Year(
		Math.round((startYear ?? EARTH_PRESENT_YEAR) - yearsAgo),
	)
}

function badge({
	id,
	r_xyz,
	region,
	text,
	swatch,
	icon,
	iconColor,
	rank,
}: HazardBadgeInput): MapBadge {
	const x = r_xyz[3 * region]
	const y = r_xyz[3 * region + 1]
	const z = r_xyz[3 * region + 2]
	return {
		id,
		latitude: Math.asin(z / Math.hypot(x, y, z)) * RAD_TO_DEG,
		longitude: Math.atan2(y, x) * RAD_TO_DEG,
		text,
		swatch,
		icon,
		iconColor,
		rank,
	}
}

export const HAZARD_BADGES = { badge, formatYear }
