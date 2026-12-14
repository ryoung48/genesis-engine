import type { Quake } from "@/model/geography/terrain/earthquakes/types"
import { uiHazardBadges } from "@/ui/components/tokens"
import { HAZARD_BADGES } from "@/ui/genesis/shared/hazard-badges"
import type { MapBadge } from "@/ui/genesis/shared/map-badges/types"

const LOWEST_MAGNITUDE = 7
const BINS_PER_UNIT = 2

export function quakeBin(magnitude: number): number {
	const bin = Math.floor((magnitude - LOWEST_MAGNITUDE) * BINS_PER_UNIT)
	return Math.max(0, Math.min(uiHazardBadges.quakeSeverity.length - 1, bin))
}

export function buildQuakeBadges({
	quakes,
	r_xyz,
	startYear,
}: {
	quakes: Quake[]
	r_xyz: Float32Array
	startYear: number | undefined
}): MapBadge[] {
	return quakes.map((quake, id) =>
		HAZARD_BADGES.badge({
			id,
			r_xyz,
			region: quake.region,
			text: `M${quake.magnitude.toFixed(1)} · ${HAZARD_BADGES.formatYear({ yearsAgo: quake.years, startYear })}`,
			swatch: uiHazardBadges.quakeSeverity[quakeBin(quake.magnitude)],
			icon: null,
			iconColor: null,
			rank: 0,
		}),
	)
}
