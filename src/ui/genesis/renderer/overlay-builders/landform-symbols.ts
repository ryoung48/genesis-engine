import { LANDFORMS } from "@/model/geography/terrain/landforms"
import type {
	GenesisLandformSites,
	LandformType,
} from "@/model/geography/terrain/landforms/types"
import { LANDFORM_ICON_PATHS } from "@/ui/components/primitives/icons/landform-icon-paths"
import { uiLandformBadges } from "@/ui/components/tokens"
import { HAZARD_BADGES } from "@/ui/genesis/shared/hazard-badges"
import type { MapBadge } from "@/ui/genesis/shared/map-badges/types"

const LABEL: Record<LandformType, string> = {
	atoll: "Atoll",
	barrierReef: "Barrier reef",
	fjordCoast: "Fjords",
	seaCliffs: "Sea cliffs",
	riverDelta: "River delta",
	blueHole: "Blue holes",
	greatWaterfall: "Great waterfall",
	waterfall: "Waterfall",
	canyon: "Canyon",
	gorge: "Gorge",
	saltFlat: "Salt flat",
	saltLake: "Salt lake",
	towerKarst: "Tower karst",
	stoneForest: "Stone forest",
	sinkholeField: "Sinkholes",
	greatCave: "Great cave",
	sandSea: "Sand sea",
	mesas: "Mesas",
	badlands: "Badlands",
	greatPeak: "Great peak",
	riftValley: "Rift valley",
	caldera: "Caldera",
	volcano: "Volcano",
	geyserField: "Geysers",
	mountainGlacier: "Glacier",
	trench: "Ocean trench",
	impactCrater: "Impact crater",
	lavaLake: "Lava lake",
}

export function buildLandformBadges({
	sites,
	r_xyz,
}: {
	sites: GenesisLandformSites
	r_xyz: Float32Array
}): MapBadge[] {
	return Array.from(sites.region, (region, id) => {
		const type = LANDFORMS.types[sites.type[id]]
		return HAZARD_BADGES.badge({
			id,
			r_xyz,
			region,
			text: LABEL[type],
			swatch: uiLandformBadges[LANDFORMS.groupOf[type]],
			icon: LANDFORM_ICON_PATHS[type],
			iconColor: uiLandformBadges.icon,
			rank: sites.rank[id],
		})
	})
}
