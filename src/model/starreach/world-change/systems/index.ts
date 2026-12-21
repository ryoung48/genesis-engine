import { GRAPH } from "@/model/shared/graph"
import { MATRIX } from "@/model/shared/matrix"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { BODIES } from "@/model/starreach/generation/bodies"
import { PLANET_FEATURES } from "@/model/starreach/generation/features"
import { DEPOSITS } from "@/model/starreach/generation/deposits"
import { SPECIAL_BODIES } from "@/model/starreach/generation/special/bodies"
import { SYSTEM_TEMPLATES } from "@/model/starreach/generation/systems"
import { WORLD_LANES } from "@/model/starreach/world-change/lanes"
import type {
	AppendParams,
	BaseAngleParams,
	DrawParams,
	GrowParams,
	JumpsParams,
	Nearest,
	NearestParams,
	OriginPointParams,
	RollParams,
	SpawnedSystem,
	SpawnSystemParams,
	SpawnWindow,
	Spot,
	SpotParams,
} from "@/model/starreach/world-change/systems/types"

const BUFFER_DISTANCE = 10 // common/defines/00_defines.txt:1362 SPAWN_SYSTEM_BUFFER_DISTANCE
const ATTEMPTS = 15 // 00_defines.txt:1364 SPAWN_SYSTEM_ATTEMPTS
const LENIENT_ATTEMPTS = 2 // 00_defines.txt:1366 ALLOW_UNACCEPTABLE_SYSTEM_THRESHOLD
const FULL_TURN = 360
const QUARTER_TURN = 90
const NO_SECTOR = -1
const NO_OWNER = -1
const NO_PARTITION = -1
const CENTER = 0 // 00_defines.txt:1364: after the last attempt the system "defaults to the center of the galaxy"
const FULL_CIRCLE: SpawnWindow = { min: 0, max: FULL_TURN }
const UNBOUNDED_JUMPS: SpawnWindow = { min: 0, max: 0 }

function nearest({ state, x, y }: NearestParams): Nearest | null {
	const { positions, systemCount } = state.galaxy
	let best: Nearest | null = null
	for (let system = 0; system < systemCount; system++) {
		const distance = Math.hypot(positions[system * 2]! - x, positions[system * 2 + 1]! - y)
		if (best === null || distance < best.distance) best = { system, distance }
	}
	return best
}

function originPoint({ state, origin }: OriginPointParams): { x: number; y: number } {
	if (origin === "center") return { x: CENTER, y: CENTER }
	return { x: state.galaxy.positions[origin * 2]!, y: state.galaxy.positions[origin * 2 + 1]! }
}

function baseAngle({ state, origin, direction }: BaseAngleParams): number {
	if (direction === "none") return 0
	const { x, y } = originPoint({ state, origin })
	const outward = x === 0 && y === 0 ? 0 : (Math.atan2(y, x) * FULL_TURN) / (2 * Math.PI)
	if (direction === "rimwards") return outward
	return direction === "left" ? outward + QUARTER_TURN : outward - QUARTER_TURN
}

function draw({ state, origin, base, distance, orientation, rng }: DrawParams): { x: number; y: number } {
	const span = orientation.max >= orientation.min ? orientation.max - orientation.min : orientation.max + FULL_TURN - orientation.min
	const angle = ((base + orientation.min + rng.random() * span) * Math.PI) / (FULL_TURN / 2)
	const length = distance.min + rng.random() * (distance.max - distance.min)
	const from = originPoint({ state, origin })
	return { x: from.x + length * Math.cos(angle), y: from.y + length * Math.sin(angle) }
}

function withinJumps({ jumps, hops }: JumpsParams): boolean {
	if (hops < 0) return jumps.min === 0 && jumps.max === 0
	return hops >= jumps.min && (jumps.max === 0 || hops <= jumps.max)
}

function spot({ state, origin, distance, jumps, orientation, direction, rng }: SpotParams): Spot {
	const { galaxy } = state
	const dist = origin === "center" ? new Int32Array(galaxy.systemCount).fill(-1) : GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources: [origin], maxHops: galaxy.systemCount }).dist
	const base = baseAngle({ state, origin, direction })
	for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
		const { x, y } = draw({ state, origin, base, distance, orientation, rng })
		const closest = nearest({ state, x, y })
		const hops = closest === null ? -1 : dist[closest.system]! < 0 ? -1 : dist[closest.system]! + 1
		const spaced = closest === null || closest.distance >= BUFFER_DISTANCE || attempt >= ATTEMPTS - LENIENT_ATTEMPTS
		if (spaced && withinJumps({ jumps, hops })) return { x, y, nearest: closest }
	}
	return { x: CENTER, y: CENTER, nearest: nearest({ state, x: CENTER, y: CENTER }) }
}

function growGalaxy({ state, x, y }: GrowParams): number {
	const { galaxy, knowledge, sectors } = state
	const system = galaxy.systemCount
	const grownPositions = MATRIX.growRows({ values: galaxy.positions, width: 2 })
	grownPositions[system * 2] = x
	grownPositions[system * 2 + 1] = y
	galaxy.positions = grownPositions
	galaxy.partitionOf = MATRIX.growRows({ values: galaxy.partitionOf, width: 1 })
	galaxy.partitionOf[system] = NO_PARTITION
	galaxy.systemOwner = MATRIX.growRows({ values: galaxy.systemOwner, width: 1 })
	galaxy.systemOwner[system] = NO_OWNER
	galaxy.systemCount = system + 1
	WORLD_LANES.resize({ state })
	const rows = galaxy.homes.length
	const restrided = new Uint8Array(rows * galaxy.systemCount)
	for (let empire = 0; empire < rows; empire++) restrided.set(knowledge.surveyed.subarray(empire * system, (empire + 1) * system), empire * galaxy.systemCount)
	knowledge.surveyed = restrided
	if (sectors.systemSector.length === system) {
		sectors.systemSector = MATRIX.growRows({ values: sectors.systemSector, width: 1 })
		sectors.systemSector[system] = NO_SECTOR
	}
	return system
}

function roll({ state, system, first, count, rng }: RollParams): void {
	const { worlds } = state
	for (let body = first; body < first + count; body++) DEPOSITS.rollInto({ contents: worlds, deposits: worlds.deposits, body, rng })
	SPECIAL_BODIES.applySystem({ contents: worlds, deposits: worlds.deposits, system, rng })
	for (let body = first; body < first + count; body++) worlds.features.features[body] = PLANET_FEATURES.rollOne({ contents: worlds, deposits: worlds.deposits, body, rng })
}

function append({ state, x, y, initializer, rng }: AppendParams): SpawnedSystem {
	const { worlds } = state
	const system = state.galaxy.systemCount
	const { draft, template } = SYSTEM_TEMPLATES.draftOf({ template: initializer, system, empire: -1, idealClass: "", rng })
	const packed = SYSTEM_TEMPLATES.packOne({ draft, template, empire: -1, inNebula: SYSTEM_TEMPLATES.inNebulaAt({ nebulas: worlds.nebulas, x, y }) })
	growGalaxy({ state, x, y })
	const count = packed.bodies.count
	const first = BODIES.extend({ state, count })
	const { bodies, systems } = worlds
	for (let offset = 0; offset < count; offset++) {
		const body = first + offset
		bodies.system[body] = system
		bodies.parent[body] = packed.bodies.parent[offset]! < 0 ? -1 : first + packed.bodies.parent[offset]!
		bodies.classId[body] = packed.bodies.classId[offset]!
		bodies.size[body] = packed.bodies.size[offset]!
		bodies.orbit[body] = packed.bodies.orbit[offset]!
		bodies.angle[body] = packed.bodies.angle[offset]!
		bodies.ring[body] = packed.bodies.ring[offset]!
		bodies.moons[body] = packed.bodies.moons[offset]!
		bodies.primaryStar[body] = packed.bodies.primaryStar[offset]!
		bodies.homeEmpire[body] = packed.bodies.homeEmpire[offset]!
		bodies.guaranteed[body] = packed.bodies.guaranteed[offset]!
		bodies.noBlockers[body] = packed.bodies.noBlockers[offset]!
		bodies.noFeatures[body] = packed.bodies.noFeatures[offset]!
	}
	for (const [key, ops] of Object.entries(packed.systems.specialOps)) systems.specialOps[first + Number(key)] = ops
	systems.count = system + 1
	systems.firstBody = MATRIX.growRows({ values: systems.firstBody, width: 1 })
	systems.bodyCount = MATRIX.growRows({ values: systems.bodyCount, width: 1 })
	systems.inNebula = MATRIX.growRows({ values: systems.inNebula, width: 1 })
	systems.homeEmpire = MATRIX.growRows({ values: systems.homeEmpire, width: 1 })
	systems.neighborOf = MATRIX.growRows({ values: systems.neighborOf, width: 1 })
	systems.firstBody[system] = first
	systems.bodyCount[system] = count
	systems.inNebula[system] = packed.systems.inNebula[0]!
	systems.homeEmpire[system] = -1
	systems.neighborOf[system] = -1
	systems.starClass.push(packed.systems.starClass[0]!)
	systems.template.push(packed.systems.template[0]!)
	systems.belts.push(packed.systems.belts[0]!)
	roll({ state, system, first, count, rng })
	return { system, bodies: Array.from({ length: count }, (_, offset) => first + offset) }
}

function spawn({ state, origin, initializer, hyperlane, distance, jumps, orientation, direction }: SpawnSystemParams): SpawnedSystem {
	const rng = EVENT_ROLLS.rng({ state, key: `spawn-system:${state.day}:${state.galaxy.systemCount}` })
	const where = spot({
		state,
		origin,
		distance: distance ?? { min: 0, max: state.galaxy.radius },
		jumps: jumps ?? UNBOUNDED_JUMPS,
		orientation: orientation ?? FULL_CIRCLE,
		direction: direction ?? "none",
		rng,
	})
	const created = append({ state, x: where.x, y: where.y, initializer, rng })
	if (hyperlane && where.nearest !== null) WORLD_LANES.add({ state, a: created.system, b: where.nearest.system })
	return created
}

export const WORLD_SYSTEMS = { spawn }
