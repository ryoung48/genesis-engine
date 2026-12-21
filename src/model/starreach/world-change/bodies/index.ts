import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { PLANET_EFFECTS } from "@/model/starreach/apocalypse/effects"
import { BODIES } from "@/model/starreach/generation/bodies"
import { DEPOSITS } from "@/model/starreach/generation/deposits"
import { TABLES } from "@/model/starreach/tables"
import type { BodyRef, Placed, PlaceParams, SetSizeParams, SetStarClassParams, SizeRollParams, SpawnBodyParams } from "@/model/starreach/world-change/bodies/types"

const REMOVED_CLASS = "removed"
const NO_PARENT = -1
const FULL_TURN = 360
const CLASSES = new Map(TABLES.planetClasses().classes.map((row) => [row.id, row]))
const STAR_CLASSES = new Map(TABLES.starClasses().classes.map((row) => [row.id, row]))

function placed({ state, placement }: PlaceParams): Placed {
	if (placement.kind === "absolute") return { orbit: placement.orbit, angle: placement.angle }
	const { bodies } = state.worlds
	const radians = (placement.angle * Math.PI) / (FULL_TURN / 2)
	return { orbit: bodies.orbit[placement.anchor]! + placement.orbit, angle: bodies.angle[placement.anchor]! + radians }
}

function rolledSize({ classId, rng }: SizeRollParams): number {
	const range = CLASSES.get(classId)!.planetSize
	return range.min === range.max ? range.min : rng.randint(range.min, range.max)
}

function spawn({ state, system, classId, placement, deposits, size, ring, parent }: SpawnBodyParams): number {
	const row = CLASSES.get(classId)
	if (row === undefined) throw new Error(`unknown planet class ${classId}`)
	const rng = EVENT_ROLLS.rng({ state, key: `spawn-planet:${state.day}:${state.worlds.bodies.count}` })
	const where = placed({ state, placement })
	const finalSize = size ?? rolledSize({ classId, rng })
	const slots = row.colonizable ? DEPOSITS.slots({ size: finalSize, blockers: [] }) : 0
	const body = BODIES.add({ state, draft: { system, parent: parent ?? NO_PARENT, classId, size: finalSize, orbit: where.orbit, angle: where.angle, districtSlots: slots, generatorCap: 0, miningCap: 0, farmingCap: 0 } })
	const { bodies } = state.worlds
	bodies.ring[body] = ring === true ? 1 : 0
	if (parent !== undefined) bodies.moons[parent] = bodies.moons[parent]! + 1
	for (const id of deposits) DEPOSITS.add({ deposits: state.worlds.deposits, body, id })
	return body
}

function remove({ state, body }: BodyRef): boolean {
	const { bodies } = state.worlds
	if (bodies.classId[body] === REMOVED_CLASS || BODIES.isStar({ state, body })) return false
	for (const moon of BODIES.ofSystem({ state, system: bodies.system[body]! })) if (bodies.parent[moon] === body) remove({ state, body: moon })
	for (const colony of state.colonies) if (colony.body === body) PLANET_EFFECTS.destroyColony({ state, colony })
	BODIES.remove({ state, body })
	const parent = bodies.parent[body]!
	if (parent >= 0) bodies.moons[parent] = Math.max(0, bodies.moons[parent]! - 1)
	state.territory.stations = state.territory.stations.filter((station) => station.body !== body)
	state.territory.projects = state.territory.projects.filter((project) => project.kind === "outpost" || project.body !== body)
	state.terraform.projects = state.terraform.projects.filter((project) => project.body !== body)
	const gone = new Set(state.megastructures.sites.filter((site) => site.body === body).map((site) => site.id))
	state.megastructures.sites = state.megastructures.sites.filter((site) => !gone.has(site.id))
	state.megastructures.overclocks = state.megastructures.overclocks.filter((entry) => !gone.has(entry.site))
	state.megastructures.cooldowns = state.megastructures.cooldowns.filter((entry) => entry.kind === "gun" || !gone.has(entry.id))
	state.apocalypse.bodyModifiers = state.apocalypse.bodyModifiers.filter((entry) => entry.body !== body)
	state.apocalypse.orders = state.apocalypse.orders.filter((order) => order.body !== body)
	state.starbases.rings = state.starbases.rings.filter((ring) => ring.body !== body)
	state.originChains.ringColonies = state.originChains.ringColonies.filter((entry) => entry.body !== body)
	state.events.chains = state.events.chains.filter((chain) => chain.body !== body)
	return true
}

function setSize({ state, body, size }: SetSizeParams): void {
	const { bodies, deposits } = state.worlds
	bodies.size[body] = Math.min(size, 255)
	if (CLASSES.get(bodies.classId[body]!)?.colonizable === true) deposits.districtSlots[body] = DEPOSITS.slots({ size: bodies.size[body]!, blockers: deposits.blockers[body]! })
}

function setStarClass({ state, system, starClass }: SetStarClassParams): void {
	const row = STAR_CLASSES.get(starClass)
	if (row === undefined) throw new Error(`unknown star class ${starClass}`)
	const { bodies, systems } = state.worlds
	systems.starClass[system] = starClass
	let star = 0
	for (const body of BODIES.ofSystem({ state, system })) {
		if (bodies.primaryStar[body] !== 1) continue
		const classId = row.bodies[star]
		star += 1
		if (classId !== undefined) bodies.classId[body] = classId
	}
}

export const WORLD_BODIES = { spawn, remove, setSize, setStarClass }
