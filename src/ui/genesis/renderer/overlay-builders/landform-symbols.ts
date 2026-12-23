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
	barrierIslands: "Barrier islands",
	riverDelta: "River delta",
	blackSandBeach: "Black sand beach",
	blueHole: "Blue holes",
	greatWaterfall: "Great waterfall",
	waterfall: "Waterfall",
	canyon: "Canyon",
	gorge: "Gorge",
	inlandDelta: "Inland delta",
	riftLake: "Rift lake",
	saltFlat: "Salt flat",
	saltLake: "Salt lake",
	depression: "Below sea level",
	towerKarst: "Tower karst",
	stoneForest: "Stone forest",
	sinkholeField: "Sinkholes",
	greatCave: "Great cave",
	travertine: "Travertine terraces",
	sandSea: "Sand sea",
	mesas: "Mesas",
	badlands: "Badlands",
	inselberg: "Inselberg",
	greatPeak: "Great peak",
	riftValley: "Rift valley",
	caldera: "Caldera",
	floodBasalt: "Flood basalt",
	geyserField: "Geysers",
	mountainGlacier: "Glacier",
	tidewaterGlacier: "Tidewater glacier",
	trench: "Ocean trench",
	impactCrater: "Impact crater",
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
