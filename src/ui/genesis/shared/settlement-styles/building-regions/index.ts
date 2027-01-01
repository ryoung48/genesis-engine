import { GRAPH_PARTITION } from "@/model/history/sim/graph-partition"
import { HASH } from "@/model/shared/random/hash"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import type {
	GroupsParams,
	GrowRegionsParams,
	NeighbourPull,
	NeighbourStylesParams,
	PickStyleParams,
} from "@/ui/genesis/shared/settlement-styles/building-regions/types"
import { GOVERNMENT_LEAN } from "@/ui/genesis/shared/settlement-styles/government-lean"
import { HERITAGE_GRAPH } from "@/ui/genesis/shared/settlement-styles/heritage-graph"
import type { PeopledWorld } from "@/ui/genesis/shared/settlement-styles/heritage-graph/types"
import { STYLE_AFFINITY } from "@/ui/genesis/shared/settlement-styles/style-affinity"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const HERITAGES_PER_REGION = 8
const REGION_SALT = 7_411
const DEFAULT_STYLE: SettlementStyle = "gabled"

const STYLES: readonly SettlementStyle[] = [
	"gabled",
	"mediterranean",
	"onion",
	"domed",
	"mudbrick",
	"thatched",
	"pagoda",
	"indic",
	"stilted",
	"yurt",
	"pyramid",
	"lodge",
	"norse",
	"japanese",
	"tibetan",
	"polynesian",
	"pueblo",
	"towerhouse",
	"andean",
	"arctic",
]

/** Neighbouring regions should look related but not alike. */
const REGION_PULL: NeighbourPull = { same: 0.2, related: 3, unrelated: 0.5 }
/** A people that breaks from its region first looks to neighbours it could share a style with. */
const EXCEPTION_PULL: NeighbourPull = { same: 6, related: 2, unrelated: 0.5 }

/** Connected groups of heritages. */
function groups({ graph, joins, members }: GroupsParams): number[][] {
	const left = new Set(members)
	const found: number[][] = []
	for (const first of left) {
		left.delete(first)
		const group = [first]
		for (const a of group)
			for (let j = graph.adjOffset[a]; j < graph.adjOffset[a + 1]; j++) {
				const b = graph.adjList[j]
				if (!left.has(b) || !joins({ a, b })) continue
				left.delete(b)
				group.push(b)
			}
		found.push(group)
	}
	return found
}

function growRegions({ graph, seed }: GrowRegionsParams): number[][] {
	const active = Uint8Array.from(graph.climates, (climate) => (climate ? 1 : 0))
	const peoples = active.reduce((sum, on) => sum + on, 0)
	const { assignment } = GRAPH_PARTITION.computeWeightedPartition({
		nodeCount: graph.count,
		adjOffset: graph.adjOffset,
		adjList: graph.adjList,
		edgeCost: graph.cost,
		active,
		transit: null,
		seeding: {
			kind: "target",
			targetCount: Math.max(1, Math.round(peoples / HERITAGES_PER_REGION)),
			spacing: "hex",
			nodeWeight: null,
		},
		strength: "random",
		maxCost: Number.POSITIVE_INFINITY,
		seed: seed + REGION_SALT,
	})
	return groups({
		graph,
		members: [...active.keys()].filter((h) => active[h]),
		joins: ({ a, b }) => assignment[a] === assignment[b],
	})
}

function neighbourStyles({
	graph,
	members,
	styles,
}: NeighbourStylesParams): SettlementStyle[] {
	const inside = new Set(members)
	const around = new Set<number>()
	for (const a of members)
		for (let j = graph.adjOffset[a]; j < graph.adjOffset[a + 1]; j++)
			if (!inside.has(graph.adjList[j])) around.add(graph.adjList[j])
	return [...around].map((h) => styles[h]).filter((style) => style !== null)
}

function pickStyle({
	pull,
	uses,
	seed,
	...params
}: PickStyleParams): SettlementStyle {
	const { graph, members } = params
	const around = neighbourStyles(params)
	const scores = STYLES.map((style) => {
		let fit = 0
		for (const h of members) {
			const climate = graph.climates[h]
			if (climate)
				fit +=
					(STYLE_AFFINITY.fit({ style, climate }) *
						STYLE_AFFINITY.footing({ style, highland: graph.highland[h] })) /
					members.length
		}
		let company = 0
		for (const other of around) {
			const related = STYLE_AFFINITY.isRelated({ a: style, b: other })
			company +=
				other === style ? pull.same : related ? pull.related : pull.unrelated
		}
		const mean = around.length ? company / around.length : 1
		return (fit ** 3 * mean ** 2) / (1 + (uses.get(style) ?? 0))
	})
	const total = scores.reduce((sum, score) => sum + score, 0)
	let roll = total * HASH.unit({ seed, channel: members[0], salt: REGION_SALT })
	for (const [k, score] of scores.entries()) {
		roll -= score
		if (roll < 0) return STYLES[k]
	}
	return DEFAULT_STYLE
}

/** Gives each region of neighbouring heritages one style, lets peoples whose climate rules it out break away, then sways some by how they live and are ruled. */
function assign(world: PeopledWorld): SettlementStyle[] {
	const graph = HERITAGE_GRAPH.build(world)
	const seed = world.params.seed
	const styles: (SettlementStyle | null)[] = new Array(graph.count).fill(null)
	const uses = new Map<SettlementStyle, number>()
	const waiting = growRegions({ graph, seed })
	const regions: number[] = new Array(graph.count).fill(0)
	for (const members of waiting)
		for (const h of members) regions[h] = members[0]
	while (waiting.length) {
		const ranked = waiting.map((members) => ({
			members,
			known: neighbourStyles({ graph, members, styles }).length,
		}))
		ranked.sort(
			(a, b) => b.known - a.known || b.members.length - a.members.length,
		)
		const [{ members }] = ranked
		waiting.splice(waiting.indexOf(members), 1)
		const params = { graph, members, styles, uses, seed }
		const style = pickStyle({ ...params, pull: REGION_PULL })
		uses.set(style, (uses.get(style) ?? 0) + 1)
		for (const h of members) styles[h] = style
	}
	const misfits = [...styles.keys()].filter((h) => {
		const climate = graph.climates[h]
		const style = styles[h]
		return climate && style && !STYLE_AFFINITY.fit({ style, climate })
	})
	for (const h of misfits) styles[h] = null
	const exceptions = groups({
		graph,
		members: misfits,
		joins: ({ a, b }) => graph.climates[a] === graph.climates[b],
	})
	for (const members of exceptions) {
		const params = { graph, members, styles, seed, uses: new Map() }
		const style = pickStyle({ ...params, pull: EXCEPTION_PULL })
		for (const h of members) styles[h] = style
	}
	return GOVERNMENT_LEAN.apply({
		world,
		graph,
		regions,
		styles: styles.map((style) => style ?? DEFAULT_STYLE),
	})
}

const known = new WeakMap<object, SettlementStyle[]>()

const isPeopled = (world: SerializedGenesisWorld): world is PeopledWorld =>
	Boolean(world.provinces && world.cultures && world.heritages)

/** Style of each generated heritage. */
function heritageStyles(world: SerializedGenesisWorld): SettlementStyle[] {
	if (!isPeopled(world)) return []
	const styles = known.get(world.heritages) ?? assign(world)
	known.set(world.heritages, styles)
	return styles
}

export const BUILDING_REGIONS = { heritageStyles }
