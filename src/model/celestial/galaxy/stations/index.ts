import type { TechScale } from "@/model/celestial/galaxy/nations/types"
import type {
	ClaimDistanceParams,
	GalaxyStations,
	MarkNearbyParams,
	MeasureTrafficParams,
	PlaceStationsParams,
	SpreadSitesParams,
	StationKind,
	StationRules,
	StationSite,
} from "@/model/celestial/galaxy/stations/types"
import { GALAXY_SURVEY } from "@/model/celestial/galaxy/survey"
import { decodeSpectralClass } from "@/model/celestial/galaxy/systems/codes"
import { GALAXY_WORLDS } from "@/model/celestial/galaxy/worlds"
import { RNG } from "@/model/shared/random/rng"

const KINDS: StationKind[] = [
	"mining",
	"fuel",
	"trade",
	"military",
	"science",
	"habitat",
	"independent",
	"pirate",
]

const RULES: Record<TechScale, StationRules> = {
	"early-ftl": {
		miningRating: 12,
		fuelSpacing: 4,
		militarySpacing: 6,
		nationsPerTradeHub: 20,
		systemsPerColony: 24,
	},
	"established-ftl": {
		miningRating: 11,
		fuelSpacing: 3,
		militarySpacing: 5,
		nationsPerTradeHub: 6,
		systemsPerColony: 12,
	},
	"mature-ftl": {
		miningRating: 9,
		fuelSpacing: 2,
		militarySpacing: 4,
		nationsPerTradeHub: 3,
		systemsPerColony: 6,
	},
}
const TRADE_ROUTE_LANES = 12
const TRADE_HUB_SPACING = 4
const FREE_SYSTEMS_PER_INDEPENDENT = 100
const FREE_SYSTEMS_PER_HAVEN = 150
const FREE_STATION_SPACING = 4
const INDEPENDENT_CLAIM_LANES = { min: 1, max: 3 }
const HAVEN_CLAIM_LANES = { min: 2, max: 5 }

function markNearby({
	start,
	lanes,
	marked,
	adjOffset,
	adjList,
}: MarkNearbyParams): void {
	const seen = new Set([start])
	let ring = [start]
	marked[start] = 1
	for (let lane = 0; lane < lanes; lane++) {
		const next: number[] = []
		for (const system of ring)
			for (
				let edge = adjOffset[system]!;
				edge < adjOffset[system + 1]!;
				edge++
			) {
				const neighbor = adjList[edge]!
				if (seen.has(neighbor)) continue
				seen.add(neighbor)
				marked[neighbor] = 1
				next.push(neighbor)
			}
		ring = next
	}
}

function spreadSites({
	kind,
	candidates,
	occupied,
	spacing,
	limit,
	adjOffset,
	adjList,
}: SpreadSitesParams): StationSite[] {
	const marked = new Uint8Array(adjOffset.length - 1)
	const lanes = spacing - 1
	for (const start of occupied)
		markNearby({ start, lanes, marked, adjOffset, adjList })
	const sites: StationSite[] = []
	for (const system of candidates) {
		if (sites.length >= limit) break
		if (marked[system]) continue
		sites.push({ kind, system })
		markNearby({ start: system, lanes, marked, adjOffset, adjList })
	}
	return sites
}

function measureTraffic({
	ownership,
	capitals,
	settled,
	adjOffset,
	adjList,
}: MeasureTrafficParams): Float64Array {
	const traffic = new Float64Array(ownership.length)
	const isSettled = new Uint8Array(ownership.length)
	for (const system of settled) isSettled[system] = 1
	const lanes = new Int32Array(ownership.length).fill(-1)
	const previous = new Int32Array(ownership.length)
	const trips = new Int32Array(ownership.length)
	for (const capital of capitals) {
		const queue = [capital]
		lanes[capital] = 0
		for (let head = 0; head < queue.length; head++) {
			const system = queue[head]!
			if (lanes[system] === TRADE_ROUTE_LANES) continue
			for (
				let edge = adjOffset[system]!;
				edge < adjOffset[system + 1]!;
				edge++
			) {
				const neighbor = adjList[edge]!
				if (ownership[neighbor]! < 0 || lanes[neighbor]! >= 0) continue
				lanes[neighbor] = lanes[system]! + 1
				previous[neighbor] = system
				queue.push(neighbor)
			}
		}
		for (let index = queue.length - 1; index > 0; index--) {
			const system = queue[index]!
			traffic[system]! += trips[system]!
			trips[previous[system]!]! += trips[system]! + isSettled[system]!
		}
		for (const system of queue) {
			lanes[system] = -1
			trips[system] = 0
		}
	}
	return traffic
}

function measureClaimDistance({
	ownership,
	adjOffset,
	adjList,
}: ClaimDistanceParams): Int32Array {
	const distance = Int32Array.from(ownership, (nation) => (nation < 0 ? -1 : 0))
	const queue = Array.from(ownership.keys()).filter(
		(system) => ownership[system]! >= 0,
	)
	for (let head = 0; head < queue.length; head++) {
		const system = queue[head]!
		for (let edge = adjOffset[system]!; edge < adjOffset[system + 1]!; edge++) {
			const neighbor = adjList[edge]!
			if (distance[neighbor]! >= 0) continue
			distance[neighbor] = distance[system]! + 1
			queue.push(neighbor)
		}
	}
	return distance
}

function place({
	galaxySeed,
	packed,
	r_edge,
	survey,
	colonies,
	ownership,
	capitals,
	nationSize,
	techScale,
	adjOffset,
	adjList,
}: PlaceStationsParams): GalaxyStations {
	const rules = RULES[techScale]
	const network = { adjOffset, adjList }
	const rng = RNG.createRng({ seed: galaxySeed ^ 0x57a710 })
	const order = rng.shuffle(
		Array.from(r_edge.keys()).filter((system) => !r_edge[system]),
	)
	const claimed = order.filter((system) => ownership[system]! >= 0)
	const free = order.filter((system) => ownership[system]! < 0)
	const settled = Array.from(colonies.system)
	const settledSystems = new Set(settled)
	const neighborsOf = (system: number) =>
		adjList.subarray(adjOffset[system]!, adjOffset[system + 1]!)

	const colonyCount = new Int32Array(capitals.length)
	for (const nation of colonies.nation.subarray(capitals.length))
		colonyCount[nation]!++
	const habitats: StationSite[] = Array.from(capitals)
		.filter(
			(_, nation) =>
				Math.floor(nationSize[nation]! / rules.systemsPerColony) >
				colonyCount[nation]!,
		)
		.map((system) => ({ kind: "habitat", system }))

	const mines: StationSite[] = claimed
		.filter(
			(system) => survey.beltRating[survey.row[system]!]! >= rules.miningRating,
		)
		.map((system) => ({ kind: "mining", system }))

	const traffic = measureTraffic({
		ownership,
		capitals,
		settled: colonies.system,
		...network,
	})
	const hubs = spreadSites({
		kind: "trade",
		candidates: claimed
			.filter((system) => traffic[system]! > 0)
			.sort((a, b) => traffic[b]! - traffic[a]!),
		occupied: Array.from(capitals),
		spacing: TRADE_HUB_SPACING,
		limit: Math.round(capitals.length / rules.nationsPerTradeHub),
		...network,
	})

	const taken = new Set([
		...settled,
		...mines.map((site) => site.system),
		...hubs.map((site) => site.system),
	])
	const labs: StationSite[] = claimed
		.filter((system) => {
			if (taken.has(system)) return false
			const primary = decodeSpectralClass(
				packed.starSpectralClass[packed.systemStarOffset[system]!]!,
			)
			return primary === "BH" || primary === "NS"
		})
		.map((system) => ({ kind: "science", system }))
	for (const { system } of labs) taken.add(system)

	const bases = spreadSites({
		kind: "military",
		candidates: claimed.filter(
			(system) =>
				!taken.has(system) &&
				neighborsOf(system).some(
					(neighbor) =>
						ownership[neighbor]! >= 0 &&
						ownership[neighbor] !== ownership[system],
				),
		),
		occupied: [],
		spacing: rules.militarySpacing,
		limit: Infinity,
		...network,
	})
	for (const { system } of bases) taken.add(system)

	const depots = spreadSites({
		kind: "fuel",
		candidates: claimed.filter(
			(system) => survey.giantBody[survey.row[system]!]! >= 0,
		),
		occupied: Array.from(taken),
		spacing: rules.fuelSpacing,
		limit: Infinity,
		...network,
	})

	const claimDistance = measureClaimDistance({ ownership, ...network })
	const freeWithin = ({ min, max }: { min: number; max: number }) =>
		free.filter(
			(system) =>
				claimDistance[system]! >= min && claimDistance[system]! <= max,
		)
	const degree = (system: number) => neighborsOf(system).length
	const independents = spreadSites({
		kind: "independent",
		candidates: freeWithin(INDEPENDENT_CLAIM_LANES).sort(
			(a, b) => degree(b) - degree(a),
		),
		occupied: [],
		spacing: FREE_STATION_SPACING,
		limit: Math.round(free.length / FREE_SYSTEMS_PER_INDEPENDENT),
		...network,
	})
	const havens = spreadSites({
		kind: "pirate",
		candidates: freeWithin(HAVEN_CLAIM_LANES).sort(
			(a, b) => degree(a) - degree(b),
		),
		occupied: independents.map((site) => site.system),
		spacing: FREE_STATION_SPACING,
		limit: Math.round(free.length / FREE_SYSTEMS_PER_HAVEN),
		...network,
	})

	const freeSites = [...independents, ...havens]
	const freeSystems = freeSites.map((site) => site.system).sort((a, b) => a - b)
	const freeSurvey = GALAXY_SURVEY.build({
		worlds: GALAXY_WORLDS.build({
			galaxySeed,
			packed,
			capitalSystemIndices: capitals,
			systemIndices: freeSystems,
			onSystem: () => undefined,
		}),
		systems: freeSystems,
		capitals,
	})
	const sites = [
		...habitats,
		...mines,
		...hubs,
		...labs,
		...bases,
		...depots,
		...freeSites,
	]
	const anchors = sites.map(({ kind, system }) => {
		const source = ownership[system]! < 0 ? freeSurvey : survey
		const row = source.row[system]!
		const world = {
			starIndex: source.worldStar[row]!,
			bodyIndex: source.worldBody[row]!,
		}
		const belt = {
			starIndex: source.beltStar[row]!,
			bodyIndex: source.beltBody[row]!,
		}
		const giant = {
			starIndex: source.giantStar[row]!,
			bodyIndex: source.giantBody[row]!,
		}
		if (kind === "mining") return belt
		if (kind === "fuel") return giant
		if (kind === "science") return { starIndex: 0, bodyIndex: -1 }
		if (kind === "habitat" || settledSystems.has(system)) return world
		if (kind === "pirate" && belt.bodyIndex >= 0) return belt
		return giant.bodyIndex >= 0 ? giant : world
	})
	return {
		system: Int32Array.from(sites, (site) => site.system),
		kind: Uint8Array.from(sites, (site) => KINDS.indexOf(site.kind)),
		nation: Int32Array.from(sites, (site) => ownership[site.system]!),
		starIndex: Uint8Array.from(anchors, (anchor) => anchor.starIndex),
		bodyIndex: Int32Array.from(anchors, (anchor) => anchor.bodyIndex),
	}
}

export const GALAXY_STATIONS = { KINDS, place }
