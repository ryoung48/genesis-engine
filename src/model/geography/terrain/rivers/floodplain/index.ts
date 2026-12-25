import { WETLANDS } from "@/model/geography/terrain/groundwater/wetlands"
import type { DrawFloodplainRiversParams } from "@/model/geography/terrain/rivers/floodplain/types"
import { RIVER_LINE } from "@/model/geography/terrain/rivers/line"
import { RIVER_REGIME } from "@/model/geography/terrain/rivers/regime"

// Adds the rivers behind floodplain wetlands that the major-river cutoffs left off the map, each followed down to a
// river already drawn, the sea or its basin floor. Settlement and farming read `drawn`; trade, travel and battles read
// `visible`, which still marks major rivers alone
function draw({
	mesh,
	elevation,
	riverLand,
	wetlandKind,
	rainfallAnnual,
	petMonthly,
	rivers,
}: DrawFloodplainRiversParams): void {
	const { lines, flow, drainTarget, drawn } = rivers
	const added = new Uint8Array(mesh.numRegions)
	const cells: number[] = []
	for (let r = 0; r < mesh.numRegions; r++) {
		if (wetlandKind[r] !== WETLANDS.code.floodplain) continue
		let cur = r
		while (cur >= 0 && riverLand[cur] && !drawn[cur] && !added[cur]) {
			added[cur] = 1
			cells.push(cur)
			cur = drainTarget[cur]
		}
	}

	const years = RIVER_REGIME.classify({
		flowMonthly: rivers.flow_monthly,
		numRegions: mesh.numRegions,
		cells,
		rainfallAnnual,
		petMonthly,
	})
	const fed = new Uint8Array(mesh.numRegions)
	for (const r of cells) {
		rivers.regime[r] = years.regime[r]
		rivers.floodFrom[r] = years.floodFrom[r]
		rivers.floodTo[r] = years.floodTo[r]
		rivers.farFed[r] = years.farFed[r]
		if (drainTarget[r] >= 0) fed[drainTarget[r]] = 1
	}

	const vertexOf = (region: number) =>
		RIVER_LINE.vertex({
			mesh,
			region,
			flow: flow[region],
			elevation,
			regime: rivers.regime[region],
		})
	for (const head of cells) {
		if (fed[head]) continue
		const line = [vertexOf(head)]
		drawn[head] = 1
		let last = head
		let next = drainTarget[head]
		while (next >= 0 && riverLand[next]) {
			line.push(vertexOf(next))
			last = next
			if (drawn[next]) break
			drawn[next] = 1
			next = drainTarget[next]
		}
		if (next >= 0 && !riverLand[next])
			line.push(
				RIVER_LINE.vertex({
					mesh,
					region: next,
					flow: flow[last],
					elevation,
					regime: rivers.regime[last],
				}),
			)
		if (line.length >= 2) lines.push(line)
	}
}

export const FLOODPLAIN_RIVERS = { draw }
