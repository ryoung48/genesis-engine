import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { HASH } from "@/model/shared/random/hash"
import { uiParchment } from "@/ui/components/tokens"
import { FRAME } from "@/ui/genesis/renderer/settlement-sprawl/frame"
import { SPRAWL_GROUND } from "@/ui/genesis/renderer/settlement-sprawl/ground"
import { SPRAWL_LAYOUT } from "@/ui/genesis/renderer/settlement-sprawl/layout"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type {
	TownPath,
	TownPoint,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type {
	Spot,
	WayKind,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import { SPRAWL_TILES } from "@/ui/genesis/renderer/settlement-sprawl/tiles"
import { PROSPECTS } from "@/ui/genesis/renderer/settlement-sprawl/waymarks/prospects"
import type { LandTheme } from "@/ui/genesis/renderer/settlement-sprawl/waymarks/prospects/types"
import { WAYMARK_SCENES } from "@/ui/genesis/renderer/settlement-sprawl/waymarks/scenes"
import type {
	AdriftParams,
	CharteredRoad,
	FindParams,
	Landing,
	LandingParams,
	Neighbourhood,
	OutlookParams,
	RoomParams,
	SettledWaymark,
	SettleParams,
	StakeParams,
	SurroundParams,
	WallParams,
	Waymark,
	WaymarkTheme,
} from "@/ui/genesis/renderer/settlement-sprawl/waymarks/types"

const { house } = uiParchment.sprawl
const CHANNEL = 23
/** Any two waymarks stand at least this far apart, in house widths. */
const APART = 11
/** Villages and camps fill in the country, so they may stand closer to other waymarks. */
const VILLAGE_APART = 7
/** Farthest from a town that anything is built, in house widths. */
const REACH = 90
/** For each theme, how far apart two of a kind stand, and how far beyond the edge of a town, in house widths. Those that depend most on their own spot choose first. */
const THEMES: Record<
	LandTheme,
	{ apart: number; from: number; to: number; share: number }
> = {
	mine: { apart: 30, from: 3, to: REACH, share: 1 },
	castle: { apart: 44, from: 7, to: 60, share: 0.75 },
	watchtower: { apart: 34, from: 6, to: 45, share: 0.8 },
	monastery: { apart: 38, from: 6, to: 40, share: 0.65 },
	quarry: { apart: 46, from: 5, to: 28, share: 0.9 },
	mounds: { apart: 48, from: 7, to: 70, share: 0.6 },
	stones: { apart: 55, from: 7, to: 70, share: 0.6 },
	fishery: { apart: 22, from: 4.5, to: REACH, share: 0.7 },
	loggers: { apart: 30, from: 7, to: REACH, share: 0.7 },
	village: { apart: 20, from: 6.5, to: REACH, share: 0.75 },
	ruins: { apart: 150, from: 14, to: REACH, share: 0.35 },
	deserted: { apart: 90, from: 10, to: REACH, share: 0.35 },
	// Ships are lost off any coast, however far from a town, and take no room on land.
	shipwreck: { apart: 150, from: -Infinity, to: Infinity, share: 0.5 },
}
/** Rare things choose their places before the rest, or nothing would be left for them. */
const RARE: ReadonlySet<WaymarkTheme> = new Set(["ruins", "deserted"])
const FILLING: ReadonlySet<WaymarkTheme> = new Set([
	"fishery",
	"loggers",
	"village",
])
const LAND_THEMES = Object.keys(THEMES) as LandTheme[]
const ALL: readonly WaymarkTheme[] = ["inn", ...LAND_THEMES]
/** Lengths of open road between towns that one inn serves, and the least that needs one, in house widths. */
const INN = { every: 32, least: 8, leastMinor: 11, clear: 3 }
/** How far from its place a waymark may move to find room, in house widths, and by what steps. */
const LEEWAY = 3.4
const STEP = 0.5
const TURNS = 12
/** Clear ground beside a road: an inn stands close to it. */
const VERGE = { inn: 0.28, other: 0.9 }
/** How far toward the sea things on the coast stand. */
const SHORE: Partial<Record<WaymarkTheme, number>> = {
	watchtower: 0.3,
	fishery: 0.5,
	shipwreck: 0.5,
}
/** Farthest that a fishing village may lie from its boats, in house widths, and how long its jetty and boats are. */
const LANDING = { reach: 2.9, step: 0.15, headings: 24, pier: 0.75, hull: 0.42 }
const GRAIN = 0.45
/** How far from the coast a wreck may lie, by what steps it is looked for, and the water kept clear around it, in house widths. */
const ADRIFT = { reach: 6, step: 0.4, headings: 16, clear: 0.2 }
const BERTH = 1

const apart = (a: Vec3, b: Vec3) =>
	Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

/** Picks the places for inns, mines, monasteries and the like over the whole land, a few to each stretch of country. */
function find({ ground, towns, roads }: FindParams): Map<string, Waymark[]> {
	const { mesh, isLand } = ground.world
	const { r_xyz, adjOffset, adjList, numRegions } = mesh
	const regionAt = SPRAWL_GROUND.regions(ground)
	const pointOf = (region: number): Vec3 => [
		r_xyz[3 * region],
		r_xyz[3 * region + 1],
		r_xyz[3 * region + 2],
	]
	const found = new Map<string, Waymark[]>()
	const taken = new Map(ALL.map((theme) => [theme, new Uint8Array(numRegions)]))
	const crowded = new Uint8Array(numRegions)
	const hemmed = new Uint8Array(numRegions)
	const visited = new Int32Array(numRegions)
	const queued = new Int32Array(numRegions)
	let visit = 0

	/** Runs for every place taken, over every region around it, so it makes no arrays. */
	function surround({ region, reach, visit: mark }: SurroundParams): void {
		const x = r_xyz[3 * region]
		const y = r_xyz[3 * region + 1]
		const z = r_xyz[3 * region + 2]
		const within = reach * reach
		visit++
		visited[region] = visit
		queued[0] = region
		for (let head = 0, end = 1; head < end; head++) {
			const next = queued[head]
			mark(next)
			for (let i = adjOffset[next]; i < adjOffset[next + 1]; i++) {
				const other = adjList[i]
				if (visited[other] === visit) continue
				const dx = r_xyz[3 * other] - x
				const dy = r_xyz[3 * other + 1] - y
				const dz = r_xyz[3 * other + 2] - z
				if (dx * dx + dy * dy + dz * dz >= within) continue
				visited[other] = visit
				queued[end++] = other
			}
		}
	}

	const near = neighbourhood()

	/** Spreads out from all the towns at once over the land. */
	function neighbourhood(): Neighbourhood {
		const town = new Int32Array(numRegions).fill(-1)
		const away = new Float64Array(numRegions)
		const queue: number[] = []
		towns.forEach(({ at }, k) => {
			const region = regionAt(at)
			if (town[region] >= 0) return
			town[region] = k
			away[region] = -SPRAWL_LAYOUT.radius(towns[k]) / house
			queue.push(region)
		})
		for (let head = 0; head < queue.length; head++) {
			const region = queue[head]
			const home = towns[town[region]]
			const edge = SPRAWL_LAYOUT.radius(home)
			for (let i = adjOffset[region]; i < adjOffset[region + 1]; i++) {
				const next = adjList[i]
				if (!isLand[next]) continue
				const far = (apart(home.at, pointOf(next)) - edge) / house
				if (far > REACH || (town[next] >= 0 && away[next] <= far)) continue
				town[next] = town[region]
				away[next] = far
				queue.push(next)
			}
		}
		return { town, away }
	}

	function stake({ theme, region, at }: StakeParams): void {
		const tile = SPRAWL_TILES.keyOf(at)
		const list = found.get(tile) ?? []
		list.push({
			theme,
			at,
			town: towns[near.town[region]]?.id ?? -1,
			seed: region,
			...(theme === "village" &&
				ground.world.topography[region] === CLASSIFICATION.topoHill && {
					land: "highland" as const,
				}),
		})
		found.set(tile, list)
		const same = taken.get(theme)!
		surround({
			region,
			reach: (theme === "inn" ? INN.every / 2 : THEMES[theme].apart) * house,
			visit: (other) => {
				same[other] = 1
			},
		})
		if (theme === "shipwreck") return
		surround({
			region,
			reach: APART * house,
			visit: (other) => {
				crowded[other] = 1
			},
		})
		surround({
			region,
			reach: VILLAGE_APART * house,
			visit: (other) => {
				hemmed[other] = 1
			},
		})
	}

	/** Puts inns along the open road, evenly between one town and the next. */
	function addInns({ points, major, regions }: CharteredRoad): void {
		const pace = points.length > 1 ? apart(points[0], points[1]) / house : 1
		let from = -1
		for (let k = 0; k <= points.length; k++) {
			const open =
				k < points.length &&
				near.town[regions[k]] >= 0 &&
				near.away[regions[k]] > INN.clear
			if (open && from < 0) from = k
			if (open || from < 0) continue
			const length = (k - from) * pace
			if (length > (major ? INN.least : INN.leastMinor)) {
				const count = Math.max(1, Math.round(length / INN.every))
				for (let inn = 0; inn < count; inn++) {
					const at = Math.floor(from + ((inn + 0.5) * (k - from)) / count)
					const region = regions[at]
					if (!crowded[region] && !taken.get("inn")![region])
						stake({ theme: "inn", region, at: points[at] })
				}
			}
			from = -1
		}
	}

	/** Coastal towers stand out at the water's edge. */
	function outlook({ region, share }: OutlookParams): Vec3 {
		const at = pointOf(region)
		for (let i = adjOffset[region]; i < adjOffset[region + 1]; i++) {
			if (isLand[adjList[i]]) continue
			const sea = pointOf(adjList[i])
			return [
				at[0] + share * (sea[0] - at[0]),
				at[1] + share * (sea[1] - at[1]),
				at[2] + share * (sea[2] - at[2]),
			]
		}
		return at
	}

	// Busy roads first, so that an inn at a crossing stands on the better one.
	const chartered = roads.roads
		.map((road) => ({ ...road, regions: road.points.map(regionAt) }))
		.sort((a, b) => Number(b.major) - Number(a.major))
	/** Halfway ground, where the land of one town ends and that of the next begins. */
	const isMarch = (region: number) =>
		adjList
			.subarray(adjOffset[region], adjOffset[region + 1])
			.some(
				(other) =>
					near.town[other] >= 0 && near.town[other] !== near.town[region],
			)
	const prospects = PROSPECTS.prospector({
		ground,
		isMarch,
		roadside: new Set(chartered.flatMap(({ regions }) => regions)),
	})
	const byTurn = [
		...LAND_THEMES.filter((theme) => RARE.has(theme)),
		...LAND_THEMES.filter((theme) => !RARE.has(theme)),
	]
	for (const theme of byTurn) {
		const salt = LAND_THEMES.indexOf(theme)
		const { from, to, share } = THEMES[theme]
		const shore = SHORE[theme]
		const same = taken.get(theme)!
		const atSea = theme === "shipwreck"
		const full = atSea ? null : FILLING.has(theme) ? hemmed : crowded
		const sites: { region: number; rank: number }[] = []
		for (let region = 0; region < numRegions; region++) {
			const town = near.town[region]
			const away = near.away[region]
			if (!isLand[region] || full?.[region]) continue
			if (!atSea && (town < 0 || away < from || away > to)) continue
			const worth = prospects[theme]({
				region,
				population: towns[town]?.population ?? 0,
			})
			if (worth <= 0) continue
			const luck = HASH.unit({ seed: region, channel: CHANNEL, salt })
			sites.push({ region, rank: luck ** (1 / worth) })
		}
		sites.sort((a, b) => b.rank - a.rank)
		for (const { region } of sites) {
			if (full?.[region] || same[region]) continue
			// Leaving some places empty keeps them from falling into an even pattern.
			if (HASH.unit({ seed: region, channel: CHANNEL + 1, salt }) > share) {
				surround({
					region,
					reach: 0.5 * THEMES[theme].apart * house,
					visit: (other) => {
						same[other] = 1
					},
				})
				continue
			}
			stake({
				theme,
				region,
				at: shore ? outlook({ region, share: shore }) : pointOf(region),
			})
		}
		// Ore lies where it lies, but everything else gives way to the roads.
		if (theme === "mine") chartered.forEach(addInns)
	}
	return found
}

/** Ramparts run around the court with the left hand inside, so the far side runs leftward. */
function wallOf({ built, from, to }: WallParams): WayKind {
	return built === "rampart" ? (to[0] > from[0] ? "wall" : "farWall") : built
}

/** Finds the nearest water with room for a jetty and a boat or two beside it. */
function landing({ middle, isWater }: LandingParams): Landing | null {
	const { reach, step, headings, pier, hull } = LANDING
	const holds = ([x, y]: TownPoint) =>
		[-hull, 0, hull].every(
			(across) => isWater([x + across, y]) && isWater([x + across, y + 0.2]),
		)
	for (let length = step; length < reach; length += step)
		for (let k = 0; k < headings; k++) {
			const heading = PLANE.ray((2 * Math.PI * k) / headings)
			const along = (far: number, aside = 0): TownPoint => [
				middle[0] + far * heading[0] - aside * heading[1],
				middle[1] + far * heading[1] + aside * heading[0],
			]
			if (!isWater(along(length)) || !isWater(along(length + pier))) continue
			const boats = [
				along(length + pier, 0.6),
				along(length + pier + 0.2, -0.75),
			].filter(holds)
			if (boats.length)
				return { jetty: [along(length - step), along(length + pier)], boats }
		}
	return null
}

/** Finds the water nearest a place with room for all of a wreck. */
function adrift({ scene, isWater, spun }: AdriftParams): TownPoint | null {
	const { reach, step, headings, clear } = ADRIFT
	const width = scene.width + 2 * clear
	const height = scene.height + 2 * clear
	const across = Math.ceil(width / GRAIN)
	const up = Math.ceil(height / GRAIN)
	const holds = ([x, y]: TownPoint) => {
		for (let i = 0; i <= across; i++)
			for (let j = 0; j <= up; j++)
				if (
					!isWater([
						x + width * (i / across - 0.5),
						y - clear + (height * j) / up,
					])
				)
					return false
		return true
	}
	for (let k = 0; k <= Math.floor(reach / step) * headings; k++) {
		const foot = PLANE.step({
			from: [0, -scene.height / 2],
			heading: PLANE.ray(spun + (2 * Math.PI * k) / headings),
			length: step * Math.ceil(k / headings),
		})
		if (holds(foot)) return foot
	}
	return null
}

/** Finds room for a waymark at its place or close by, clear of water, roads and all that the towns have built. */
function settle({
	waymark,
	pole,
	stretch,
	style,
	way,
	ground,
	roads,
	towns,
}: SettleParams): SettledWaymark | null {
	const { theme, seed, land } = waymark
	let salt = 0
	const roll = () => HASH.unit({ seed, channel: CHANNEL + 2, salt: salt++ })
	const { pointAt, planeOf } = FRAME.at({ at: waymark.at, pole, stretch })
	const scene = WAYMARK_SCENES.of({ theme, style, land, way, roll })
	const verge = theme === "inn" ? VERGE.inn : VERGE.other
	const paths: TownPath[] = [
		...roads.map(({ points }) => points.map(planeOf)),
		...towns.flatMap(({ ways }) =>
			ways.map(({ from, to }) => [planeOf(from.at), planeOf(to.at)]),
		),
	]
	const rooms = towns.flatMap(({ outliers }) =>
		outliers.map(({ at, reach }) => ({
			at: planeOf(at),
			reach: reach / house,
		})),
	)
	const isFree = ({ foot, scene: { width, height } }: RoomParams) => {
		const across = Math.ceil(width / GRAIN)
		const up = Math.ceil(height / GRAIN)
		for (let i = 0; i <= across; i++)
			for (let j = 0; j <= up; j++) {
				const point: TownPoint = [
					foot[0] + width * (i / across - 0.5),
					foot[1] + (height * j) / up,
				]
				if (
					rooms.some(({ at, reach }) => PLANE.length([at, point]) < reach) ||
					paths.some((path) => PLANE.distance({ point, path }) < verge)
				)
					return false
				const at = pointAt(point)
				if (
					towns.some((town) => town.covers({ at, margin: BERTH })) ||
					ground.heightAt(at) === null
				)
					return false
			}
		return true
	}
	const spun = roll() * 2 * Math.PI
	const isWater = (point: TownPoint) => {
		const at = pointAt(point)
		return (
			ground.heightAt(at) === null &&
			!towns.some((town) => town.covers({ at, margin: BERTH }))
		)
	}
	const afloat = (point: TownPoint) => ({ at: pointAt(point), elevation: 0 })
	if (theme === "shipwreck") {
		const foot = adrift({ scene, isWater, spun })
		if (!foot) return null
		const spot = ([x, y]: TownPoint) => afloat([foot[0] + x, foot[1] + y])
		return {
			houses: scene.props.map((prop) => ({
				...spot(prop.foot),
				kind: prop.kind,
				size: prop.size,
				outlying: true,
			})),
			ways: [],
			clearing: {
				...spot([0, scene.height / 2]),
				reach: house * (0.5 * Math.max(scene.width, scene.height) + 0.35),
			},
		}
	}
	const rings = Math.floor(LEEWAY / STEP)
	for (let k = 0; k <= rings * TURNS; k++) {
		const foot = PLANE.step({
			from: [0, -scene.height / 2],
			heading: PLANE.ray(spun + (2 * Math.PI * k) / TURNS),
			length: STEP * Math.ceil(k / TURNS),
		})
		if (!isFree({ foot, scene })) continue
		const mooring =
			theme === "fishery"
				? landing({
						middle: [foot[0], foot[1] + scene.height / 2],
						isWater,
					})
				: null
		if (theme === "fishery" && !mooring) continue
		const spot = ([x, y]: TownPoint): Spot => {
			const at = pointAt([foot[0] + x, foot[1] + y])
			return { at, elevation: ground.heightAt(at) ?? 0 }
		}
		return {
			houses: [
				...scene.props.map((prop) => ({
					...spot(prop.foot),
					kind: prop.kind,
					size: prop.size,
					outlying: true,
				})),
				...(mooring?.boats ?? []).map((point) => ({
					...afloat(point),
					kind: "skiff" as const,
					size: 0.8,
					outlying: true,
				})),
			],
			ways: [
				...scene.walls.flatMap((path) =>
					path.slice(1).map((to, i) => ({
						kind: wallOf({ built: scene.wall, from: path[i], to }),
						from: spot(path[i]),
						to: spot(to),
						outlying: true,
					})),
				),
				...(mooring
					? [
							{
								kind: "jetty" as const,
								from: afloat(mooring.jetty[0]),
								to: afloat(mooring.jetty[1]),
								outlying: true,
							},
						]
					: []),
			],
			clearing: {
				...spot([0, scene.height / 2]),
				reach: house * (0.5 * Math.max(scene.width, scene.height) + 0.35),
			},
		}
	}
	return null
}

/** Farthest ground that settling a waymark may ask about, in radians. */
const farthest = house * (LEEWAY + 4)

export const WAYMARKS = { find, settle, farthest }
