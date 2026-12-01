import type { FrontierParams } from "@/model/history/sim/nations/stateless-frontier/types"

function find({
	nationCount,
	assignment,
	regionProvince,
	regionAdjOffset,
	regionAdjList,
	isLand,
	settled,
	desolate,
}: FrontierParams): Uint8Array {
	const bordered = new Uint8Array(nationCount)
	for (let r = 0; r < regionProvince.length; r++) {
		const p = regionProvince[r]
		if (!isLand[r] || p < 0 || desolate[p] || !settled[p] || assignment[p] >= 0)
			continue
		for (let j = regionAdjOffset[r]; j < regionAdjOffset[r + 1]; j++) {
			const q = regionAdjList[j]
			const neighbor = regionProvince[q]
			if (!isLand[q] || neighbor < 0) continue
			const nation = assignment[neighbor]
			if (nation >= 0) bordered[nation] = 1
		}
	}
	return bordered
}

export const STATELESS_FRONTIER = { find }
