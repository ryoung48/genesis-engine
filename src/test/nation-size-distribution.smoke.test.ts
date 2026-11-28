import { expect, it } from "vitest"
import { PROVINCE_STATUS } from "@/model/history/record/status"
import type { WorldFrame } from "@/model/history/world-frame/types"
import { buildNationSizeDistribution } from "@/ui/genesis/political/nation-size-distribution"

it("counts a vassal and its overlord separately by their own land", () => {
	const frame = {
		provinceNation: Int32Array.of(1, 1, 2, 3),
		provinceStatus: Uint8Array.of(
			PROVINCE_STATUS.code.state,
			PROVINCE_STATUS.code.state,
			PROVINCE_STATUS.code.state,
			PROVINCE_STATUS.code.stateless,
		),
		nations: new Map([
			[1, { relations: { overlord: -1 } }],
			[2, { relations: { overlord: 1 } }],
		]),
	} as unknown as WorldFrame
	const counts = buildNationSizeDistribution(frame).map(
		(bucket) => bucket.count,
	)
	expect(counts).toEqual([1, 1, 0, 0, 0, 0, 0])
})
