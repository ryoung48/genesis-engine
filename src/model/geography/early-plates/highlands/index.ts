import { DISTRIBUTED_BODIES } from "@/model/geography/distributed/bodies"
import type { Highlands } from "@/model/geography/distributed/highlands/types"
import { EARLY_CONFIG } from "@/model/geography/early-plates/early-config"
import type { RaiseEarlyRangesParams } from "@/model/geography/early-plates/highlands/types"
import { MATH } from "@/model/shared/math/core"

const L = EARLY_CONFIG.lift

function raise({
	mesh,
	ranges,
	inlandKm,
	thin,
	wide,
	patch,
}: RaiseEarlyRangesParams): Highlands {
	const n = mesh.numRegions
	const liftKm = new Float32Array(n)
	const rangeOf = new Int16Array(n).fill(-1)
	const gate = inlandKm.map((inland) =>
		inland > 0 ? 1 - Math.exp(-inland / L.gateKm) : 0,
	)
	ranges.forEach(({ strand, alongKm, distKm, widthKm }, id) => {
		const { track, topKm } = strand
		for (let r = 0; r < n; r++) {
			if (gate[r] <= 0 || distKm[r] > 3 * widthKm[r]) continue
			const streak = L.thinShare * thin[r] + (1 - L.thinShare) * wide[r]
			const t =
				distKm[r] / widthKm[r] -
				Math.min(L.mostRagged, L.raggedKm / widthKm[r]) * streak
			const lift =
				gate[r] *
				MATH.ramp({ range: L.edge, x: t }) *
				(DISTRIBUTED_BODIES.valueAt({
					values: topKm,
					at: alongKm[r] / track.lengthKm,
				}) +
					L.streakKm * streak)
			if (lift <= liftKm[r]) continue
			liftKm[r] = lift
			rangeOf[r] = id
		}
	})
	for (let r = 0; r < n; r++) {
		if (gate[r] <= 0) continue
		liftKm[r] = Math.max(
			liftKm[r],
			L.ribs.topKm *
				MATH.ramp({
					range: L.ribs.from,
					x:
						L.ribs.thin * thin[r] +
						L.ribs.wide * wide[r] +
						L.ribs.patch * patch[r],
				}) *
				MATH.ramp({ range: L.ribs.inlandKm, x: inlandKm[r] }),
		)
	}
	return { liftKm, rangeOf }
}

export const EARLY_HIGHLANDS = { raise }
