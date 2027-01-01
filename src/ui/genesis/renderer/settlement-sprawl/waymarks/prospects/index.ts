import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { COMMODITIES } from "@/model/geography/terrain/deposits/commodities"
import type { CommodityId } from "@/model/geography/terrain/deposits/commodities/types"
import { uiParchment } from "@/ui/components/tokens"
import { SPRAWL_GROUND } from "@/ui/genesis/renderer/settlement-sprawl/ground"
import { KNOWN_MINES } from "@/ui/genesis/renderer/settlement-sprawl/waymarks/known-mines"
import type {
	OreParams,
	Prospector,
	ProspectorParams,
} from "@/ui/genesis/renderer/settlement-sprawl/waymarks/prospects/types"
import { TERRAIN_ICONS } from "@/ui/genesis/shared/terrain-icons"

const indexesOf = (ids: readonly CommodityId[]) =>
	COMMODITIES.list.flatMap(({ id }, k) => (ids.includes(id) ? [k] : []))
const MINED = indexesOf([
	"iron",
	"copper",
	"gold",
	"silver",
	"tin",
	"leadZinc",
	"salt",
	"coal",
	"mercury",
	"gems",
])
const QUARRIED = indexesOf(["stone", "marble"])
const RICH = 3
/** Judges how well each region suits what people build out in the country. */
function prospector({
	ground,
	roadside,
	isMarch,
}: ProspectorParams): Prospector {
	const { world } = ground
	const { topography, isLand, deposits, mesh } = world
	const { adjOffset, adjList, numRegions } = mesh
	const knownMines = deposits
		? new Set<number>()
		: KNOWN_MINES.regions({ regionAt: SPRAWL_GROUND.regions(ground) })
	const isHigh = (region: number) =>
		topography[region] === CLASSIFICATION.topoHill ||
		topography[region] === CLASSIFICATION.topoMountain
	const around = (region: number) =>
		adjList.subarray(adjOffset[region], adjOffset[region + 1])
	const byRoad = new Uint8Array(numRegions)
	for (const region of roadside) {
		byRoad[region] = 1
		for (const other of around(region)) byRoad[other] = 1
	}
	const isByRoad = (region: number) => byRoad[region] === 1
	const grade = ({ region, ores }: OreParams) =>
		deposits
			? Math.max(
					...ores.map((commodity) =>
						COMMODITIES.grade(
							COMMODITIES.richness({
								rows: deposits.rows,
								numRegions,
								region,
								commodity,
							}),
						),
					),
				)
			: 0
	const coverAt = (region: number) => TERRAIN_ICONS.coverAt({ world, region })
	const isOpen = (region: number) => {
		const cover = coverAt(region)
		return (
			(cover === "open" || cover === "woodland") &&
			topography[region] !== CLASSIFICATION.topoMarsh
		)
	}

	return {
		mine: ({ region }) => {
			if (!deposits) return knownMines.has(region) ? 1 : 0
			if (grade({ region, ores: MINED }) < RICH) return 0
			return isHigh(region) ? 1 : 0.3
		},
		quarry: ({ region, population }) => {
			if (population < uiParchment.walls.townFrom) return 0
			const good = grade({ region, ores: QUARRIED }) === RICH
			if (isHigh(region)) return good ? 1 : 0.6
			return good ? 0.3 : 0
		},
		monastery: ({ region }) => {
			const cover = coverAt(region)
			if (!cover || topography[region] === CLASSIFICATION.topoMarsh) return 0
			if (isHigh(region)) return 1
			return cover === "forest" ? 0.5 : 0.25
		},
		watchtower: ({ region }) => {
			const near = around(region)
			if (near.some((other) => topography[other] === CLASSIFICATION.topoOcean))
				return isHigh(region) ? 1 : 0.5
			if (!isHigh(region)) return 0
			return isByRoad(region) ? 0.7 : 0
		},
		castle: ({ region }) => {
			if (!coverAt(region)) return 0
			if (topography[region] === CLASSIFICATION.topoMarsh) return 0
			if (isByRoad(region)) {
				if (isHigh(region)) return 1
				return isMarch(region) ? 0.5 : 0
			}
			if (isHigh(region)) return isMarch(region) ? 0.5 : 0.2
			return 0
		},
		mounds: ({ region }) => {
			if (!isOpen(region)) return coverAt(region) === "forest" ? 0.15 : 0
			return isHigh(region) ? 0.3 : 1
		},
		fishery: ({ region }) => {
			if (!around(region).some((other) => !isLand[other])) return 0
			return isHigh(region) ? 0.5 : 1
		},
		loggers: ({ region }) => {
			if (coverAt(region) !== "forest") return 0
			if (topography[region] === CLASSIFICATION.topoMarsh) return 0
			return topography[region] === CLASSIFICATION.topoMountain ? 0.3 : 1
		},
		village: ({ region }) => {
			const cover = coverAt(region)
			if (!cover || topography[region] === CLASSIFICATION.topoMarsh) return 0
			if (isByRoad(region)) return 0
			const remote = around(region).some(isByRoad) ? 0.3 : 1
			if (topography[region] === CLASSIFICATION.topoMountain)
				return 0.3 * remote
			return (isOpen(region) ? 1 : 0.5) * remote
		},
		ruins: ({ region }) => {
			if (TERRAIN_ICONS.isSnowy({ world, region })) return 0
			if (topography[region] === CLASSIFICATION.topoMarsh) return 0
			if (topography[region] === CLASSIFICATION.topoMountain) return 0
			return isByRoad(region) ? 0.2 : 1
		},
		deserted: ({ region }) => {
			if (!coverAt(region) || isByRoad(region)) return 0
			if (topography[region] === CLASSIFICATION.topoMarsh) return 0
			return topography[region] === CLASSIFICATION.topoMountain ? 0.3 : 1
		},
		// Groves out of legend grow only on invented worlds.
		cursed: ({ region }) => {
			if (world.isEarthImport || isByRoad(region)) return 0
			if (topography[region] === CLASSIFICATION.topoMountain) return 0
			const cover = coverAt(region)
			if (cover === "forest") return 1
			return cover === "woodland" ? 0.5 : 0
		},
		fungal: ({ region }) => {
			if (world.isEarthImport || isByRoad(region)) return 0
			if (topography[region] === CLASSIFICATION.topoMountain) return 0
			if (TERRAIN_ICONS.isSnowy({ world, region })) return 0
			if (topography[region] === CLASSIFICATION.topoMarsh) return 1
			return coverAt(region) === "forest" ? 1 : 0
		},
		stones: ({ region }) => {
			if (!coverAt(region)) return 0
			if (topography[region] === CLASSIFICATION.topoMountain) return 0
			if (isHigh(region)) return 1
			const atSea = around(region).some((other) => !isLand[other])
			return atSea || isOpen(region) ? 0.5 : 0.2
		},
	}
}

export const PROSPECTS = { prospector }
