import type { RiverVertexParams } from "@/model/geography/terrain/rivers/line/types"
import type { RiverVertex } from "@/model/geography/terrain/rivers/types"

const DEG = 180 / Math.PI

function vertex({
	mesh: { r_xyz },
	region,
	flow,
	elevation,
	regime,
}: RiverVertexParams): RiverVertex {
	const x = r_xyz[3 * region]
	const y = r_xyz[3 * region + 1]
	const z = r_xyz[3 * region + 2]
	return [
		Math.atan2(y, x) * DEG,
		Math.asin(Math.max(-1, Math.min(1, z))) * DEG,
		flow,
		elevation[region],
		regime,
	]
}

export const RIVER_LINE = { vertex }
