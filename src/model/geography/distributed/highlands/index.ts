import { DISTRIBUTED_BODIES } from "@/model/geography/distributed/bodies"
import { DISTRIBUTED_CONFIG } from "@/model/geography/distributed/distributed-config"
import type {
	FramedRange,
	FrameRangesParams,
	Highlands,
	RaiseRangesParams,
} from "@/model/geography/distributed/highlands/types"
import { DISTRIBUTED_OUTLINE } from "@/model/geography/distributed/outline"
import { MATH } from "@/model/shared/math/core"

const R = DISTRIBUTED_CONFIG.ranges
const FRAME_KM = 1900

function frame({ mesh, ranges }: FrameRangesParams): FramedRange[] {
	return ranges.map((strand) => ({
		...DISTRIBUTED_OUTLINE.frameStrand({ mesh, strand, reachKm: FRAME_KM }),
		strand,
		coastal: strand.coastal,
	}))
}

function raise({
	mesh,
	ranges,
	inlandKm,
	thin,
	wide,
	patch,
}: RaiseRangesParams): Highlands {
	const n = mesh.numRegions
	const liftKm = new Float32Array(n)
	const rangeOf = new Int16Array(n).fill(-1)
	const gate = inlandKm.map((inland) =>
		inland > 0 ? 1 - Math.exp(-inland / R.gateKm) : 0,
	)
	ranges.forEach(({ strand, alongKm, distKm, widthKm }, id) => {
		const { track, topKm } = strand
		for (let r = 0; r < n; r++) {
			if (gate[r] <= 0 || distKm[r] > 3 * widthKm[r]) continue
			const t =
				distKm[r] / widthKm[r] -
				Math.min(1, R.raggedKm / widthKm[r]) *
					(R.raggedThin * thin[r] + R.raggedWide * wide[r])
			const lift =
				gate[r] *
				DISTRIBUTED_BODIES.valueAt({
					values: topKm,
					at: alongKm[r] / track.lengthKm,
				}) *
				MATH.ramp({ range: R.edge, x: t })
			if (lift <= liftKm[r]) continue
			liftKm[r] = lift
			rangeOf[r] = id
		}
	})
	for (let r = 0; r < n; r++) {
		if (gate[r] <= 0) continue
		const rib =
			R.ribs.topKm *
			MATH.ramp({
				range: R.ribs.from,
				x:
					R.ribs.thin * thin[r] +
					R.ribs.wide * wide[r] +
					R.ribs.patch * patch[r],
			}) *
			MATH.ramp({ range: R.ribs.inlandKm, x: inlandKm[r] })
		liftKm[r] = Math.max(liftKm[r], rib)
	}
	return { liftKm, rangeOf }
}

export const DISTRIBUTED_HIGHLANDS = { frame, raise }
