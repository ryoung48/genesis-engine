import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { LaneRef, RangeRef, SourceRef } from "@/model/starreach/diplomacy/relations/border-range/types"
import { PriorityHeap } from "@/model/shared/min-heap"

const NO_RANGE = 2147483647
const LENGTHS = new WeakMap<Int32Array, Float64Array>()

function laneLengths({ state }: LaneRef): Float64Array {
	const { laneAdjOffset, laneAdjList, positions } = state.galaxy
	const cached = LENGTHS.get(laneAdjList)
	if (cached !== undefined) return cached
	const lengths = new Float64Array(laneAdjList.length)
	for (let node = 0; node < laneAdjOffset.length - 1; node++) {
		for (let slot = laneAdjOffset[node]!; slot < laneAdjOffset[node + 1]!; slot++) {
			const next = laneAdjList[slot]!
			lengths[slot] = Math.floor(Math.hypot(positions[node * 2]! - positions[next * 2]!, positions[node * 2 + 1]! - positions[next * 2 + 1]!))
		}
	}
	LENGTHS.set(laneAdjList, lengths)
	return lengths
}

function ownedSystems({ state }: RangeRef): number[][] {
	const owned = Array.from({ length: state.galaxy.homes.length }, (): number[] => [])
	state.galaxy.systemOwner.forEach((owner, system) => {
		if (owner >= 0) owned[owner]!.push(system)
	})
	return owned
}

function fromEmpire({ state, empire, owned }: SourceRef): void {
	const { galaxy, relations } = state
	const count = galaxy.homes.length
	const lengths = laneLengths({ state })
	const dist = new Float64Array(galaxy.systemCount).fill(Number.POSITIVE_INFINITY)
	const heap = new PriorityHeap<number>()
	const adjacent = new Uint8Array(count)
	for (const system of owned) {
		dist[system] = 0
		heap.push(0, system)
	}
	for (let entry = heap.pop(); entry !== undefined; entry = heap.pop()) {
		const node = entry.value
		if (entry.key > dist[node]!) continue
		for (let slot = galaxy.laneAdjOffset[node]!; slot < galaxy.laneAdjOffset[node + 1]!; slot++) {
			const next = galaxy.laneAdjList[slot]!
			const total = entry.key + lengths[slot]!
			if (entry.key === 0 && galaxy.systemOwner[next]! >= 0 && galaxy.systemOwner[next] !== empire) adjacent[galaxy.systemOwner[next]!] = 1
			if (total >= dist[next]!) continue
			dist[next] = total
			heap.push(total, next)
		}
	}
	const nearest = new Float64Array(count).fill(NO_RANGE)
	for (let system = 0; system < galaxy.systemCount; system++) {
		const owner = galaxy.systemOwner[system]!
		if (owner >= 0 && owner !== empire && dist[system]! < nearest[owner]!) nearest[owner] = dist[system]!
	}
	for (let other = 0; other < count; other++) {
		if (other === empire) continue
		const range = adjacent[other] === 1 ? 0 : nearest[other]!
		relations.range[empire * count + other] = range
		relations.range[other * count + empire] = range
	}
}

function refresh({ state }: RangeRef): void {
	const owned = ownedSystems({ state })
	state.relations.range.fill(NO_RANGE)
	owned.forEach((systems, empire) => {
		if (systems.length === 0 || ACTOR_ROSTER.kindOf({ state, empire }) !== "regular") return
		fromEmpire({ state, empire, owned: systems })
	})
}

export const BORDER_RANGE = { NO_RANGE, refresh }
