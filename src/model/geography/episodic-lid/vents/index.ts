import { EPISODIC_CONFIG } from "@/model/geography/episodic-lid/episodic-config"
import type { EpisodicSitesParams } from "@/model/geography/episodic-lid/vents/types"
import type { VolcanoSite } from "@/model/geography/terrain/volcano-edifices/types"
import { MATH } from "@/model/shared/math/core"
import { RNG } from "@/model/shared/random/rng"

const SITE_SALT = 0x7e61

function sites({ space, seed, vents }: EpisodicSitesParams): VolcanoSite[] {
	const rng = RNG.makeRng((seed ^ SITE_SALT) >>> 0)
	return vents.map(({ at, strike, kind }): VolcanoSite => {
		const { heightKm, radiusKm } = EPISODIC_CONFIG.cones[kind]
		return {
			cell: space.nearest({ x: at[0], y: at[1], z: at[2] }),
			kind,
			heightKm: MATH.within({ range: heightKm, at: rng() }),
			radiusKm: MATH.within({ range: radiusKm, at: rng() }),
			ageMyr: 0,
			strike,
			floorKm: null,
			active: true,
			supervolcano: false,
		}
	})
}

export const EPISODIC_VENTS = { sites }
