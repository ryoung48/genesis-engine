import type { ByLandParams } from "@/model/society/province-links/types"

// Province adjacency also joins coasts that face each other over water. This
// marks, for each adjacency entry, whether the two provinces share a border.
function byLand({
	provinces: { adjOffset, adjList, regionProvince },
	regionAdjOffset,
	regionAdjList,
}: ByLandParams): Uint8Array {
	const land = new Uint8Array(adjList.length)
	for (let region = 0; region < regionProvince.length; region++) {
		const p = regionProvince[region]
		if (p < 0) continue
		for (
			let i = regionAdjOffset[region];
			i < regionAdjOffset[region + 1];
			i++
		) {
			const q = regionProvince[regionAdjList[i]]
			if (q < 0 || q === p) continue
			for (let j = adjOffset[p]; j < adjOffset[p + 1]; j++)
				if (adjList[j] === q) land[j] = 1
		}
	}
	return land
}

export const PROVINCE_LINKS = { byLand }
