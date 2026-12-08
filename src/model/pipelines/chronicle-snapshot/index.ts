import { CHRONICLE } from "@/model/history/chronicle"
import { CHRONICLE_REALMS } from "@/model/history/chronicle/realms"
import { STEERING } from "@/model/history/chronicle/steering"
import type {
	Chronicle,
	ChronicleAnchor,
	ChronicleGraph,
} from "@/model/history/chronicle/types"
import { NATIONS } from "@/model/history/sim/nations"
import { DISTRIBUTION_TARGETS } from "@/model/history/sim/nations/calibration"
import { DISTRIBUTION_PROJECTION } from "@/model/history/sim/nations/calibration/projection"
import { COLONIAL } from "@/model/history/sim/nations/colonial"
import { PLACEMENT } from "@/model/history/sim/nations/placement"
import type {
	AdvanceChronicleParams,
	AnchorCapacityParams,
	AnchorsParams,
	BuildGraphParams,
	BuiltAnchors,
	ChronicleAnchorsParams,
	ChronicleSnapshot,
	GenerateChronicleParams,
	GeneratedChronicle,
	MaskCountParams,
	ProjectedAnchorParams,
	SnapshotParams,
	UnitsParams,
} from "@/model/pipelines/chronicle-snapshot/types"
import { SETTLEMENT_AT } from "@/model/pipelines/settlement-at"
import { TIMING } from "@/model/shared/timing"
import { FARMING_WAY_OF_LIFE } from "@/model/society/farming/way-of-life"
import { STATEHOOD_DATES } from "@/model/society/migration/statehood-dates"
import { TECH_LEVEL } from "@/model/society/tech-level"
import { TECH_START } from "@/model/society/tech-level/start-year"

const ANCHOR_LEVELS = TECH_LEVEL.sizeAnchors

function count({ mask }: MaskCountParams): number {
	return mask.reduce((sum, value) => sum + value, 0)
}

function anchorYears({ source }: Pick<AnchorsParams, "source">): number[] {
	return TECH_START.targetYears({
		farming: source.farming.startClock,
		areaKm2: source.migration.areaKm2,
		graph: source.provinces,
		horizonYear: source.horizonYear,
		targets: [...ANCHOR_LEVELS, COLONIAL.baselineLeaderLevel],
	})
}

function anchors({
	source,
	built,
	requestedYear,
	stepYears,
}: AnchorsParams): BuiltAnchors {
	const all =
		built ??
		(() => {
			const years = anchorYears({ source })
			return {
				levels: ANCHOR_LEVELS,
				years: years.slice(0, ANCHOR_LEVELS.length),
				masks: [] as Uint8Array[],
				colonialYear: years[ANCHOR_LEVELS.length],
			}
		})()
	const first = all.years.findIndex((year) => year >= requestedYear + stepYears)
	const needed = first < 0 ? all.years.length : first + 1
	for (let k = all.masks.length; k < needed; k++) {
		const required = all.masks[k - 1] ?? new Uint8Array(source.provinces.count)
		const settlement = SETTLEMENT_AT.at({
			source,
			startYear: all.years[k],
			leaderLevel: all.levels[k],
		})
		const mask = SETTLEMENT_AT.held({
			source,
			startYear: all.years[k],
			leaderLevel: all.levels[k],
			settlement,
			required,
		})
		if (count({ mask }) < count({ mask: required }))
			throw new Error("State-held land shrank between anchors")
		all.masks.push(mask)
	}
	return all
}

function anchorCapacity({
	source,
	built,
	units,
	index,
}: AnchorCapacityParams): Float64Array {
	const field = FARMING_WAY_OF_LIFE.wayOfLife({
		farming: source.farming,
		graph: source.provinces,
		year: built.years[index],
		leaderLevel: built.levels[index],
	})
	return Float64Array.from(
		units,
		(size, province) => size * field.density[province],
	)
}

function buildGraph({ source }: BuildGraphParams): ChronicleGraph {
	const { provinces, migration } = source
	return {
		count: provinces.count,
		adjOffset: provinces.adjOffset,
		adjList: provinces.adjList,
		units: Float64Array.from(
			provinces.areaKm2 as Float32Array,
			(area) => area / 10000,
		),
		capacity: [],
		landmassId: provinces.landmassId,
		waterAccess: provinces.waterAccess,
		maturity: Float32Array.from(migration.arrivalYear, (year) => -year),
		provinceSeeds: provinces.seeds,
		r_xyz: source.r_xyz,
		maxSpreadRad: PLACEMENT.maxSpreadRad(source.planetRadiusKm),
	}
}

function units({ graph, mask }: UnitsParams): number {
	let total = 0
	for (let p = 0; p < graph.count; p++) if (mask[p]) total += graph.units[p]
	return total
}

function projectedAnchor({
	level,
	units: capacity,
}: ProjectedAnchorParams): Pick<ChronicleAnchor, "countTarget" | "shares"> {
	const projected = DISTRIBUTION_PROJECTION.projectComponent({
		capacity: Math.max(1, Math.round(capacity)),
		profile: DISTRIBUTION_TARGETS.profile({
			year: DISTRIBUTION_TARGETS.calibrationYear({ leaderLevel: level }),
		}),
	})
	const shares = new Array<number>(STEERING.binCount).fill(0)
	let total = 0
	for (const size of projected.sizes) {
		shares[STEERING.binOf({ area: size })] += size
		total += size
	}
	return {
		countTarget: projected.sizes.length,
		shares: shares.map((share) => share / total),
	}
}

function chronicleAnchors({
	graph,
	built,
}: ChronicleAnchorsParams): ChronicleAnchor[] {
	return built.masks.map((mask, k) => ({
		year: built.years[k],
		leaderLevel: built.levels[k],
		...projectedAnchor({
			level: built.levels[k],
			units: units({ graph, mask }),
		}),
	}))
}

function advance({
	source,
	seed,
	built,
	previous,
	untilYear,
	config,
}: AdvanceChronicleParams): Chronicle {
	const graph = previous?.graph ?? buildGraph({ source })
	const statehoodYear = STATEHOOD_DATES.build({
		masks: built.masks,
		years: built.years,
		graph: source.provinces,
		seed,
	})
	for (let index = graph.capacity.length; index < built.masks.length; index++)
		graph.capacity.push(
			anchorCapacity({ source, built, units: graph.units, index }),
		)
	const list = chronicleAnchors({ graph, built })
	return previous
		? CHRONICLE.extend({
				chronicle: previous,
				statehoodYear,
				anchors: list,
				untilYear,
			})
		: CHRONICLE.run({
				graph,
				statehoodYear,
				anchors: list,
				colonialYear: built.colonialYear,
				seed,
				config,
				untilYear,
			})
}

function snapshot({
	chronicle,
	source,
	seed,
	year,
	habitability,
}: SnapshotParams): ChronicleSnapshot {
	const state = CHRONICLE.stateAt({ chronicle, year })
	const { provinces } = source
	const { realms } = state
	const index = new Int32Array(realms.count).fill(-1)
	const nations: number[] = []
	for (let realm = 0; realm < realms.count; realm++)
		if (realms.alive[realm] && realms.provinces[realm] > 0) {
			index[realm] = nations.length
			nations.push(realm)
		}
	const assignment = Int32Array.from(state.owner, (owner) =>
		owner >= 0 ? index[owner] : -1,
	)
	const statehoodMask = Uint8Array.from(chronicle.statehoodYear, (date) =>
		date <= year ? 1 : 0,
	)
	const active = Uint8Array.from(assignment, (nation) => (nation >= 0 ? 1 : 0))
	const { titles, titleMembers } = NATIONS.buildTitles({
		provinces,
		active,
		habitability,
		waterAccess: provinces.waterAccess,
	})
	const hierarchy = NATIONS.assemble({
		provinces,
		titles,
		titleMembers,
		habitability,
		assignment,
		seeds: nations.map((realm) => realms.seat[realm]),
		sizes: nations.map((realm) => realms.provinces[realm]),
		nationTypes: Uint8Array.from(nations, (realm) => realms.government[realm]),
		nationColonizer: Int32Array.from(nations, (realm) =>
			realms.tie[realm] === CHRONICLE_REALMS.colonyTie
				? index[realms.overlord[realm]]
				: -1,
		),
		waterAccess: provinces.waterAccess,
		seed,
	})
	return {
		nations: hierarchy,
		realmOf: Int32Array.from(nations),
		statehoodMask,
		overlord: Int32Array.from(nations, (realm) =>
			realms.overlord[realm] >= 0 ? index[realms.overlord[realm]] : -1,
		),
		allies: [...state.alliances].flatMap((key) => {
			const [a, b] = CHRONICLE_REALMS.pairMembers({ key })
			return index[a] >= 0 && index[b] >= 0
				? [[index[a], index[b]] as [number, number]]
				: []
		}),
		state,
	}
}

function generate({
	source,
	seed,
	requestedYear,
	habitability,
	cache,
	config,
	timings,
}: GenerateChronicleParams): GeneratedChronicle {
	const built = TIMING.measure({
		stage: "statehood anchors",
		timings,
		fn: () =>
			anchors({
				source,
				built: cache?.built ?? null,
				requestedYear,
				stepYears: config.stepYears,
			}),
	})
	const chronicle = TIMING.measure({
		stage: "chronicle",
		timings,
		fn: () =>
			advance({
				source,
				seed,
				built,
				previous: cache?.chronicle ?? null,
				untilYear: requestedYear,
				config,
			}),
	})
	return {
		cache: { source, built, chronicle, year: requestedYear },
		snapshot: TIMING.measure({
			stage: "chronicle snapshot",
			timings,
			fn: () =>
				snapshot({
					chronicle,
					source,
					seed,
					year: requestedYear,
					habitability,
				}),
		}),
	}
}

export const CHRONICLE_SNAPSHOT = {
	anchors,
	advance,
	snapshot,
	generate,
}
