import { ACTOR_LANES } from "@/model/starreach/actors/lanes"
import type { NaturalWormholeRef } from "@/model/starreach/world-change/bypasses/types"
import { WORLD_LANES } from "@/model/starreach/world-change/lanes"

const ENTROPY_WORMHOLE = "entropy_wormhole" // common/bypass/00_bypasses.txt:385
const NODE_TEMPLATE = "hyperthermia" // the template of the hyperthermia_system initializer, whose flag the bypass's scripted_connection node block tests (00_bypasses.txt:405-407)

function link({ state }: Pick<NaturalWormholeRef, "state">): void {
	const ends = state.actors.bypasses.filter((entry) => entry.kind === "entropy").map((entry) => entry.a)
	const nodes = ends.filter((system) => state.worlds.systems.template[system] === NODE_TEMPLATE)
	const nexuses = ends.filter((system) => state.worlds.systems.template[system] !== NODE_TEMPLATE)
	for (const nexus of nexuses) {
		for (const node of nodes) {
			if (ACTOR_LANES.isBypass({ state, a: nexus, b: node })) continue
			state.actors.bypasses.push({ kind: "wormhole", a: nexus, b: node, active: true })
			WORLD_LANES.add({ state, a: nexus, b: node })
		}
	}
}

function spawnNatural({ state, system, bypassType }: NaturalWormholeRef): void {
	if (bypassType !== ENTROPY_WORMHOLE) return
	if (state.actors.bypasses.some((entry) => entry.kind === "entropy" && entry.a === system)) return
	state.actors.bypasses.push({ kind: "entropy", a: system, b: -1, active: false })
	link({ state })
}

export const WORLD_BYPASSES = { spawnNatural }
