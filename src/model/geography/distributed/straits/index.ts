import { DISTRIBUTED_CONFIG } from "@/model/geography/distributed/distributed-config"
import type { OpenStraitsParams } from "@/model/geography/distributed/straits/types"
import { SWELLS } from "@/model/geography/lid/swells"
import { SPREAD } from "@/model/shared/spread"

const S = DISTRIBUTED_CONFIG.straits

function open({
	mesh,
	level,
	deep,
	edge,
	shoal,
	least,
}: OpenStraitsParams): void {
	const seas = SPREAD.components({
		mesh,
		isMember: (r) => level[r] <= -shoal,
		canConnect: () => true,
	})
		.cells.filter(({ length }) => length >= least)
		.sort((a, b) => b.length - a.length)
	const ocean = new Uint8Array(mesh.numRegions)
	for (const r of seas[0] ?? []) ocean[r] = 1
	for (const cells of seas.slice(1)) {
		const dist = new Float64Array(mesh.numRegions).fill(Infinity)
		const parent = new Int32Array(mesh.numRegions).fill(-1)
		for (const r of cells) dist[r] = 0
		SPREAD.km({
			mesh,
			radiusKm: SWELLS.earthKm,
			dist,
			maxKm: S.longestKm,
			canEnter: () => true,
			onReach: ({ from, to }) => {
				parent[to] = from
			},
		})
		let mouth = -1
		for (let r = 0; r < mesh.numRegions; r++)
			if (ocean[r] && (mouth < 0 || dist[r] < dist[mouth])) mouth = r
		if (mouth < 0 || dist[mouth] === Infinity) continue
		for (let r = mouth; r >= 0; r = parent[r]) {
			level[r] = Math.min(level[r], -deep)
			for (let k = mesh.adjOffset[r]; k < mesh.adjOffset[r + 1]; k++) {
				const nb = mesh.adjList[k]
				level[nb] = Math.min(level[nb], -edge)
			}
		}
		for (const r of cells) ocean[r] = 1
	}
}

export const STRAITS = { open }
