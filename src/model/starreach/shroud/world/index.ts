import { COLONY } from "@/model/starreach/colonies"
import { NOMAD_LAUNCH } from "@/model/starreach/nomads/launch"
import type { WorldParams } from "@/model/starreach/shroud/world/types"
import { WORLDS } from "@/model/starreach/worlds"
import { WORLD_BODIES } from "@/model/starreach/world-change/bodies"

const FULL_TURN_DEGREES = 360

function spawn({ state, empire, op, rng }: WorldParams): void {
	if (op.op !== "spawn-world") return
	const system = state.galaxy.homes[empire]!
	const orbit = rng.randint(op.orbitMin, op.orbitMax)
	const angle = (rng.randint(0, FULL_TURN_DEGREES - 1) * Math.PI) / (FULL_TURN_DEGREES / 2)
	const body = WORLD_BODIES.spawn({ state, system, classId: op.class, placement: { kind: "absolute", orbit, angle }, deposits: [], size: op.size })
	WORLDS.changeClass({ state, body, to: op.class, clearBlockers: true, rerollDeposits: false }) // events/shroud_events.txt:12475-12476 clear_blockers, then reroll_planet
	WORLDS.changeClass({ state, body, to: op.class, clearBlockers: false, rerollDeposits: true })
	const { deposits } = state.worlds
	const slots = deposits.districtSlots[body]!
	deposits.generatorCap[body] = slots
	deposits.miningCap[body] = slots
	deposits.farmingCap[body] = slots
	COLONY.found({ state, empire, body, pops: op.pops })
}

function arkship({ state, empire, op }: WorldParams): void {
	if (op.op !== "create-arkship") return
	NOMAD_LAUNCH.launch({ state, empire, system: state.galaxy.homes[empire]!, kind: op.kind })
}

function apply(params: WorldParams): void {
	if (params.op.op === "spawn-world") spawn(params)
	else arkship(params)
}

export const SHROUD_WORLD = { apply }
