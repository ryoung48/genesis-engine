import { FLOW } from "@/model/geography/deformable-lid/flow"
import type {
	DrawnParams,
	StreaksParams,
} from "@/model/geography/deformable-lid/streaks/types"
import { SWELLS } from "@/model/geography/lid/swells"

function even(values: Float32Array): Float32Array<ArrayBuffer> {
	const mean = values.reduce((sum, value) => sum + value, 0) / values.length
	const spread = Math.sqrt(
		values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length,
	)
	return Float32Array.from(values, (value) => (value - mean) / spread)
}

function drawer({ mesh, seed, paths }: StreaksParams) {
	const grain = SWELLS.waves({ mesh, seed })
	return ({ km, smearKm, octaves }: DrawnParams) =>
		even(
			FLOW.smear({
				paths,
				values: Float32Array.from({ length: mesh.numRegions }, (_, r) =>
					grain({ r, km, octaves }),
				),
				km: smearKm,
			}),
		)
}

export const STREAKS = { drawer }
