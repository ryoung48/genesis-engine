import { HASH } from "@/model/shared/random/hash"
import { uiTerrainIcons } from "@/ui/components/tokens"
import type {
	FarmFieldsParams,
	FarmRegionsParams,
	FarmTowns,
	FarmTownsParams,
	NearestRegionParams,
	SameTownsParams,
} from "@/ui/genesis/shared/farmland/types"
import { TERRAIN_ICONS } from "@/ui/genesis/shared/terrain-icons"
import type { TerrainIconSites } from "@/ui/genesis/shared/terrain-icons/types"

const LEAST_TOWNSPEOPLE = 10_000
/** Reach of the fields around the smallest farm town, and how much each doubling of its people adds, in radians. */
const LEAST_REACH = 0.009
const REACH_PER_DOUBLING = 0.0018
const MOST_DOUBLINGS = 7
const COPIES = 3
const GROUP_CHANNEL = 10
const EDGE_CHANNEL = 11
const GROVE_SHARE = 0.7
/** Fields always fill this share of the reach and thin out over the rest. */
const FULL_SHARE = 0.7
/** How much wider than its surroundings a field may be before it is left out. */
const ROOM_SHARE = 0.75
/** Region widths between the middle of a region beside the sea and the shore. */
const SHORE = 0.6
const FIELD = TERRAIN_ICONS.kinds.indexOf("field")

/** Whole doublings only, so a slowly growing town does not redraw the fields all the time. */
function reachFor(townspeople: number): number {
	const doublings = Math.floor(Math.log2(townspeople / LEAST_TOWNSPEOPLE))
	return LEAST_REACH + REACH_PER_DOUBLING * Math.min(doublings, MOST_DOUBLINGS)
}

/** The towns large enough to farm the land around them, biggest first. */
function towns({ world }: FarmTownsParams): FarmTowns {
	const { realSettlement, settlementRegions, urbanPopulation, mesh } = world
	const people = world.isEarthImport
		? realSettlement?.population
		: urbanPopulation
	const large = Array.from(people?.keys() ?? [])
		.filter(
			(town) =>
				people![town] >= LEAST_TOWNSPEOPLE &&
				(world.isEarthImport || (settlementRegions?.[town] ?? -1) >= 0),
		)
		.sort((a, b) => people![b] - people![a] || a - b)
	const xyz = new Float32Array(large.length * 3)
	large.forEach((town, k) => {
		if (world.isEarthImport && realSettlement) {
			const lon = (realSettlement.lons[town] * Math.PI) / 180
			const lat = (realSettlement.lats[town] * Math.PI) / 180
			xyz.set(
				[
					Math.cos(lon) * Math.cos(lat),
					Math.sin(lon) * Math.cos(lat),
					Math.sin(lat),
				],
				3 * k,
			)
		} else if (settlementRegions) {
			const region = settlementRegions[town]
			xyz.set(mesh.r_xyz.subarray(3 * region, 3 * region + 3), 3 * k)
		}
	})
	return {
		xyz,
		reach: Float32Array.from(large, (town) => reachFor(people![town])),
	}
}

function same({ a, b }: SameTownsParams): boolean {
	if (!a || !b) return a === b
	return (
		a.reach.length === b.reach.length &&
		a.reach.every((value, k) => value === b.reach[k]) &&
		a.xyz.every((value, k) => value === b.xyz[k])
	)
}

function nearestRegion({
	mesh: { r_xyz, adjOffset, adjList },
	xyz,
	from,
}: NearestRegionParams): number {
	const closeness = (region: number) =>
		r_xyz[3 * region] * xyz[0] +
		r_xyz[3 * region + 1] * xyz[1] +
		r_xyz[3 * region + 2] * xyz[2]
	let nearest = from
	for (let stepped = true; stepped; ) {
		stepped = false
		const start = nearest
		for (let k = adjOffset[start]; k < adjOffset[start + 1]; k++)
			if (closeness(adjList[k]) > closeness(nearest)) {
				nearest = adjList[k]
				stepped = true
			}
	}
	return nearest
}

/** Farmable regions around a town that can be reached without crossing water or mountains. */
function farmRegions({
	source,
	town,
	xyz,
	reach,
}: FarmRegionsParams): number[] {
	const { r_xyz, adjOffset, adjList } = source.world.mesh
	const seen = new Set([town])
	const regions = [town]
	for (const region of regions)
		for (let k = adjOffset[region]; k < adjOffset[region + 1]; k++) {
			const next = adjList[k]
			if (seen.has(next)) continue
			seen.add(next)
			const distance = Math.hypot(
				r_xyz[3 * next] - xyz[0],
				r_xyz[3 * next + 1] - xyz[1],
				r_xyz[3 * next + 2] - xyz[2],
			)
			const chance = HASH.unit({ seed: 0, channel: EDGE_CHANNEL, salt: next })
			if (distance > reach * (FULL_SHARE + (1 - FULL_SHARE) * chance)) continue
			if (TERRAIN_ICONS.farmable({ source, region: next })) regions.push(next)
		}
	return regions.filter((region) => TERRAIN_ICONS.farmable({ source, region }))
}

/** Fields for the icon layout to place, nearest to the biggest towns first. */
function fields({ source, towns }: FarmFieldsParams): TerrainIconSites {
	const { world } = source
	const { numRegions } = world.mesh
	const regionSpacing = Math.sqrt((4 * Math.PI) / numRegions)
	const toSea = TERRAIN_ICONS.seaDistances(world)
	const taken = new Set<number>()
	const id: number[] = []
	const copies: number[] = []
	const group: number[] = []
	const room: number[] = []
	const spacingPx: number[] = []
	const xyz: number[] = []
	const elevation: number[] = []
	let town = 0
	towns.reach.forEach((reach, k) => {
		const at = towns.xyz.subarray(3 * k, 3 * k + 3)
		town = nearestRegion({ mesh: world.mesh, xyz: at, from: town })
		for (const region of farmRegions({ source, town, xyz: at, reach })) {
			if (taken.has(region)) continue
			taken.add(region)
			for (let copy = 0; copy < COPIES; copy++) {
				const fieldId = region * TERRAIN_ICONS.copiesPerRegion + copy
				const large =
					HASH.unit({ seed: 0, channel: GROUP_CHANNEL, salt: fieldId }) <
					GROVE_SHARE
				const name = large ? "grove" : "few"
				const point = TERRAIN_ICONS.scatter({ world, region, copy })
				id.push(fieldId)
				copies.push(copy)
				group.push(TERRAIN_ICONS.groups.indexOf(name))
				room.push(
					Math.min(toSea[region] - SHORE, (reach / regionSpacing) * ROOM_SHARE),
				)
				spacingPx.push(uiTerrainIcons.fieldSpacingPx[name])
				xyz.push(...point.xyz)
				elevation.push(point.elevation)
			}
		}
	})
	return {
		id: Int32Array.from(id),
		copy: Uint8Array.from(copies),
		kind: new Uint8Array(id.length).fill(FIELD),
		group: Uint8Array.from(group),
		room: Float32Array.from(room),
		spacingPx: Float32Array.from(spacingPx),
		scale: new Float32Array(id.length).fill(1),
		xyz: Float32Array.from(xyz),
		elevation: Float32Array.from(elevation),
		numRegions,
	}
}

export const FARMLAND = { towns, same, fields }
