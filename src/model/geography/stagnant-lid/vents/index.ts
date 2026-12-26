import { WALKS } from "@/model/geography/lid/walks"
import { STAGNANT_CONFIG } from "@/model/geography/stagnant-lid/stagnant-config"
import type { StagnantVentsParams } from "@/model/geography/stagnant-lid/vents/types"
import type { VolcanoSite } from "@/model/geography/terrain/volcano-edifices/types"
import { MATH } from "@/model/shared/math/core"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const V = STAGNANT_CONFIG.volcano
const VENT_SALT = 0x4c41

function sites({ space, seed, bulges }: StagnantVentsParams): VolcanoSite[] {
	const rng = RNG.makeRng((seed ^ VENT_SALT) >>> 0)
	const out: VolcanoSite[] = []
	const add = ([x, y, z]: Vec3) =>
		out.push({
			cell: space.nearest({ x, y, z }),
			kind: "landHotspot",
			heightKm: MATH.within({ range: V.heightKm, at: rng() }),
			radiusKm: MATH.within({ range: V.radiusKm, at: rng() }),
			ageMyr: 0,
			strike: null,
			floorKm: null,
			active: true,
			supervolcano: false,
		})
	for (const { at, radiusKm } of bulges.flatMap(({ shields }) => shields)) {
		add(at)
		if (rng() >= V.twinChance) continue
		add(
			WALKS.move({
				from: at,
				bearing: 2 * Math.PI * rng(),
				km: radiusKm * MATH.within({ range: V.twinReach, at: rng() }),
			}),
		)
	}
	return out
}

export const STAGNANT_VENTS = { sites }
