import type {
	FinishPlatesParams,
	PlateMap,
} from "@/model/geography/lid/plate-map/types"
import { SWELLS } from "@/model/geography/lid/swells"
import { SYNTHETIC_PLATES } from "@/model/geography/tectonics/synthetic-plates"
import { SPREAD } from "@/model/shared/spread"

function finish({
	mesh,
	plateOf,
	inlandKm,
	oceanBelow,
	edgeReachKm,
}: FinishPlatesParams): PlateMap {
	const n = mesh.numRegions
	const count = plateOf.reduce((most, id) => Math.max(most, id), -1) + 1
	const edgeKm = new Float64Array(n).fill(Infinity)
	const area = new Float64Array(count)
	const land = new Float64Array(count)
	for (let r = 0; r < n; r++) {
		area[plateOf[r]] += mesh.regionArea[r]
		if (inlandKm[r] > 0) land[plateOf[r]] += mesh.regionArea[r]
		for (let k = mesh.adjOffset[r]; k < mesh.adjOffset[r + 1]; k++)
			if (plateOf[mesh.adjList[k]] !== plateOf[r]) edgeKm[r] = 0
	}
	SPREAD.km({
		mesh,
		radiusKm: SWELLS.earthKm,
		dist: edgeKm,
		maxKm: edgeReachKm,
		canEnter: () => true,
		onReach: () => undefined,
	})
	const plateIds = Array.from({ length: count }, (_, id) => id)
	return {
		plates: SYNTHETIC_PLATES.buildSyntheticPlates({
			plateIds,
			plateIsOcean: new Set(
				plateIds.filter((id) => land[id] < oceanBelow * area[id]),
			),
		}),
		plateOf,
		edgeKm,
	}
}

export const PLATE_MAP = { finish }
