import type { Eruption } from "@/model/geography/terrain/eruptions/types"
import { uiHazardBadges } from "@/ui/components/tokens"
import { HAZARD_BADGES } from "@/ui/genesis/shared/hazard-badges"
import type { MapBadge } from "@/ui/genesis/shared/map-badges/types"

const LOWEST_VEI = 4

export function veiBin(vei: number): number {
	return Math.max(
		0,
		Math.min(uiHazardBadges.volcanoSeverity.length - 1, vei - LOWEST_VEI),
	)
}

export function buildVolcanoBadges({
	eruptions,
	r_xyz,
	startYear,
}: {
	eruptions: Eruption[]
	r_xyz: Float32Array
	startYear: number | undefined
}): MapBadge[] {
	return eruptions.map((eruption, id) =>
		HAZARD_BADGES.badge({
			id,
			r_xyz,
			region: eruption.region,
			text: `VEI ${eruption.vei} · ${HAZARD_BADGES.formatYear({ yearsAgo: eruption.years, startYear })}`,
			swatch: uiHazardBadges.volcanoSeverity[veiBin(eruption.vei)],
			icon: null,
			iconColor: null,
			rank: 0,
		}),
	)
}
