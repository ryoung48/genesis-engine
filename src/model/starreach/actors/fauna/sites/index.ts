import { GRAPH } from "@/model/shared/graph"
import { FAUNA_SPAWN } from "@/model/starreach/actors/fauna/spawn"
import type { Cluster, ClusterParams, InClusterParams, ReservedParams, WeightParams } from "@/model/starreach/actors/fauna/sites/types"
import type { StateRef } from "@/model/starreach/actors/fauna/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"

const C = TABLES.fauna().constants[0]
const SCENARIO = TABLES.galaxySize().scenario[0]
const FAUNA_TEMPLATES = TABLES.fauna().templates
const POOL_GROUPS = ["basic", "special-star"]
const POOL_BASE = TABLES.systemTemplates().templates.filter((row) => POOL_GROUPS.includes(row.group)).reduce((total, row) => total + (row.usageOdds?.base ?? 0), 0)
const FULL_TURN = Math.PI * 2

function clusters({ state, rng }: ClusterParams): Cluster[] {
	const scale = state.galaxy.radius / SCENARIO.radius
	const offset = rng.random() * (FULL_TURN / C.resourceClusterCount)
	return [...Array(C.resourceClusterCount).keys()].map((index) => {
		const angle = offset + (index * FULL_TURN) / C.resourceClusterCount
		return { x: Math.cos(angle) * C.clusterDistanceFromCore * scale, y: Math.sin(angle) * C.clusterDistanceFromCore * scale }
	})
}

function inCluster({ state, cluster, system }: InClusterParams): boolean {
	const { positions, radius } = state.galaxy
	const reach = C.clusterRadius * (radius / SCENARIO.radius)
	return (positions[system * 2]! - cluster.x) ** 2 + (positions[system * 2 + 1]! - cluster.y) ** 2 <= reach ** 2
}

function weightOf({ state, template, clusters: centers, system, placed }: WeightParams): number {
	if (template.maxInstances > 0 && (placed.get(template.id) ?? 0) >= template.maxInstances) return 0
	if (template.cluster < 0 || inCluster({ state, cluster: centers[template.cluster]!, system })) return template.base
	return template.base * template.outsideClusterFactor
}

function reserved({ state }: ReservedParams): Set<number> {
	const taken = new Set<number>(state.actors.primitives.map((entry) => entry.system))
	for (const bypass of state.actors.bypasses) {
		taken.add(bypass.a)
		if (bypass.b >= 0) taken.add(bypass.b)
	}
	return taken
}

function place({ state }: StateRef): void {
	const rng = STATE.rng({ state })
	const { galaxy } = state
	const near = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [...galaxy.homes], maxHops: C.empireClusterJumps }).dist
	const blocked = reserved({ state })
	const centers = clusters({ state, rng })
	const placed = new Map<string, number>()
	for (const system of rng.shuffle([...Array(galaxy.systemCount).keys()])) {
		if (galaxy.systemOwner[system] !== -1 || near[system]! >= 0 || blocked.has(system)) continue
		const weights = FAUNA_TEMPLATES.map((template) => weightOf({ state, template, clusters: centers, system, placed }))
		const total = weights.reduce((sum, weight) => sum + weight, 0)
		if (total <= 0 || rng.random() >= total / (total + POOL_BASE)) continue
		const template = FAUNA_TEMPLATES[rng.weightedIndex({ length: weights.length, weightAt: (index) => weights[index]! })]!
		placed.set(template.id, (placed.get(template.id) ?? 0) + 1)
		state.actors.fauna.sites.push({ system, template: template.id })
		FAUNA_SPAWN.template({ state, system, template })
	}
}

export const FAUNA_SITES = { place }
