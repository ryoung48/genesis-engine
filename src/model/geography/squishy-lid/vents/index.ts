import { WALKS } from "@/model/geography/lid/walks"
import { SQUISHY_CONFIG } from "@/model/geography/squishy-lid/squishy-config"
import type {
	AddVentParams,
	SquishyVentsParams,
} from "@/model/geography/squishy-lid/vents/types"
import type { VolcanoSite } from "@/model/geography/terrain/volcano-edifices/types"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import { RNG } from "@/model/shared/random/rng"

const V = SQUISHY_CONFIG.volcano
const VENT_SALT = 0x5b41

function sites({ space, seed, ground }: SquishyVentsParams): VolcanoSite[] {
	const rng = RNG.makeRng((seed ^ VENT_SALT) >>> 0)
	const out: VolcanoSite[] = []
	const add = ({ at, kind, strike, sea }: AddVentParams) =>
		out.push({
			cell: space.nearest({ x: at[0], y: at[1], z: at[2] }),
			kind,
			heightKm: MATH.within({
				range: sea ? V.seaHeightKm : V.landHeightKm,
				at: rng(),
			}),
			radiusKm: MATH.within({
				range: sea ? V.seaRadiusKm : V.landRadiusKm,
				at: rng(),
			}),
			ageMyr: 0,
			strike,
			floorKm: null,
			active: true,
			supervolcano: false,
		})
	for (const { vents } of ground.folds)
		for (const at of vents)
			add({ at, kind: "landHotspot", strike: null, sea: false })
	for (const { at, strike, sea } of ground.riftVents)
		add({ at, kind: "rift", strike, sea })
	for (const { at, north, east, radiusKm, vents, islet } of ground.coronae) {
		for (const bearing of vents) {
			const out = [0, 1, 2].map(
				(i) => Math.cos(bearing) * east[i] + Math.sin(bearing) * north[i],
			)
			add({
				at: WALKS.stride({
					at,
					along: VEC3.unit([out[0], out[1], out[2]]),
					km: radiusKm,
				}).at,
				kind: "hotspot",
				strike: null,
				sea: true,
			})
		}
		if (islet) add({ at: islet.at, kind: "hotspot", strike: null, sea: true })
	}
	return out
}

export const SQUISHY_VENTS = { sites }
