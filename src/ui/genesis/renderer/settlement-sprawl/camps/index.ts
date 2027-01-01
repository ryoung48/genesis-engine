import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { PROVINCE_STATUS } from "@/model/history/record/status"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { HASH } from "@/model/shared/random/hash"
import { FARMING_WAY_OF_LIFE } from "@/model/society/farming/way-of-life"
import { uiParchment } from "@/ui/components/tokens"
import type {
	CampLandParams,
	Country,
	FenceParams,
	FindCampsParams,
	StatelessParams,
	StatusParams,
} from "@/ui/genesis/renderer/settlement-sprawl/camps/types"
import { SPRAWL_GROUND } from "@/ui/genesis/renderer/settlement-sprawl/ground"
import type { TownGround } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import { SPRAWL_TILES } from "@/ui/genesis/renderer/settlement-sprawl/tiles"
import type {
	CampLand,
	CampWay,
	Waymark,
} from "@/ui/genesis/renderer/settlement-sprawl/waymarks/types"
import { displayYear, getWayOfLife } from "@/ui/genesis/shared/farming-display"
import { SETTLEMENT_STYLES } from "@/ui/genesis/shared/settlement-styles"
import type { SettlementStylesParams } from "@/ui/genesis/shared/settlement-styles/types"
import { TERRAIN_ICONS } from "@/ui/genesis/shared/terrain-icons"

const { house } = uiParchment.sprawl
const CHANNEL = 29
/** Camps stand at least this far from one another and from other waymarks, in house widths. */
const APART = { camps: 14, waymarks: 7 }
/** Share of the places for a camp that hold one, so that they do not line the border evenly. */
const SHARE = 0.75

const apart = (a: Vec3, b: Vec3) =>
	Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

/** What holds each province at the moment on show. */
function statusOf({ world, frame }: StatusParams): Uint8Array | null {
	if (frame?.provinceStatus) return frame.provinceStatus
	const { provinces, nations } = world
	const sovereign = frame?.provinceNation ?? nations?.sovereign
	if (!provinces || !sovereign) return null
	return PROVINCE_STATUS.initial({
		desolate: provinces.desolate,
		sovereign,
		migrationWave: undefined,
		settlementWave: undefined,
	})
}

function country({
	world,
	frame,
	heritageByCulture,
}: SettlementStylesParams): Country | null {
	const status = statusOf({ world, frame })
	if (!status) return null
	const styles = SETTLEMENT_STYLES.byProvince({
		world,
		frame,
		heritageByCulture,
	})
	const field = getWayOfLife({
		world,
		year: displayYear({ world, timeMs: frame?.timeMs ?? null }),
	})
	const ways = Array.from(status, (_, province): CampWay => {
		if (!field) return "forage"
		const way = FARMING_WAY_OF_LIFE.modeOf({ field, province })
		return way === "uninhabited" ? "forage" : way
	})
	return { status, styles, ways }
}

/** The kind of country a camp is pitched in, which decides how it is built. */
function landOf({ world, region }: CampLandParams): CampLand {
	const topography = world.topography[region]
	if (topography === CLASSIFICATION.topoMarsh) return "marsh"
	const plants = TERRAIN_ICONS.plantsAt({ world, region })
	if (!plants) return "ice"
	const { main, mixedIn, cover } = plants
	if (topography === CLASSIFICATION.topoMountain) return "highland"
	if (main === "tundra") return "tundra"
	if (cover === "bare" || mixedIn === "cactus") return "desert"
	if (topography === CLASSIFICATION.topoHill) return "highland"
	if (main === "rainforest" || main === "palm") return "jungle"
	if (main === "spruce" || main === "larch" || main === "redwood")
		return "taiga"
	if (main === "baobab") return "savanna"
	if (main === "grass") return mixedIn === "scrub" ? "steppe" : "savanna"
	return cover === "open" ? "steppe" : "woods"
}

/** Whether a region belongs to no state. */
function statelessness({ ground, status }: StatelessParams) {
	const { isLand, provinces } = ground.world
	const holds = (region: number) =>
		isLand[region] ? status[provinces!.regionProvince[region]] : undefined
	return {
		stateless: (region: number) =>
			holds(region) === PROVINCE_STATUS.code.stateless,
		ruled: (region: number) => holds(region) === PROVINCE_STATUS.code.state,
	}
}

/** Keeps a camp from straying over the border while it looks for room. */
function fence({ ground, status, open }: FenceParams): TownGround {
	const { ruled } = statelessness({ ground, status })
	const regionAt = SPRAWL_GROUND.regions(ground)
	return {
		dry: open.dry,
		heightAt: (at) => (ruled(regionAt(at)) ? null : open.heightAt(at)),
	}
}

/** Pitches tribal camps in stateless country where it meets the land of a state. */
function find({
	ground,
	status,
	waymarks,
}: FindCampsParams): Map<string, Waymark[]> {
	const { world } = ground
	const found = new Map<string, Waymark[]>()
	if (!world.provinces) return found
	const { r_xyz, adjOffset, adjList, numRegions } = world.mesh
	const { stateless, ruled } = statelessness({ ground, status })
	const pointOf = (region: number): Vec3 => [
		r_xyz[3 * region],
		r_xyz[3 * region + 1],
		r_xyz[3 * region + 2],
	]
	const sites: { region: number; rank: number }[] = []
	for (let region = 0; region < numRegions; region++) {
		if (!stateless(region)) continue
		if (adjList.subarray(adjOffset[region], adjOffset[region + 1]).some(ruled))
			sites.push({
				region,
				rank: HASH.unit({ seed: region, channel: CHANNEL, salt: 0 }),
			})
	}
	sites.sort((a, b) => a.rank - b.rank)
	const taken = new Uint8Array(numRegions)
	function keepOff(region: number): void {
		const middle = pointOf(region)
		const seen = new Set([region])
		for (const next of seen) {
			taken[next] = 1
			for (let i = adjOffset[next]; i < adjOffset[next + 1]; i++)
				if (apart(middle, pointOf(adjList[i])) < APART.camps * house)
					seen.add(adjList[i])
		}
	}
	for (const { region } of sites) {
		if (taken[region]) continue
		keepOff(region)
		if (HASH.unit({ seed: region, channel: CHANNEL, salt: 1 }) > SHARE) continue
		const at = pointOf(region)
		const reach = APART.waymarks * house
		const crowded = SPRAWL_TILES.around({ at, reach }).some((tile) =>
			waymarks.get(tile)?.some((other) => apart(other.at, at) < reach),
		)
		if (crowded) continue
		const tile = SPRAWL_TILES.keyOf(at)
		const list = found.get(tile) ?? []
		list.push({
			theme: "camp",
			land: landOf({ world, region }),
			at,
			town: -1,
			seed: region,
		})
		found.set(tile, list)
	}
	return found
}

export const CAMPS = { country, find, fence }
