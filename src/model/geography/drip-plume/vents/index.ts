import { DRIP_PLUME_CONFIG } from "@/model/geography/drip-plume/drip-plume-config"
import type {
	AddVentParams,
	DripVents,
	DripVentsParams,
	MoveParams,
} from "@/model/geography/drip-plume/vents/types"
import { SWELLS } from "@/model/geography/lid/swells"
import { CRUST } from "@/model/geography/tectonics/crust"
import type { VolcanoSite } from "@/model/geography/terrain/volcano-edifices/types"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const V = DRIP_PLUME_CONFIG.volcano
const VENT_SALT = 0x3d41

function move({ from, bearing, km }: MoveParams): Vec3 {
	const side = VEC3.unit(
		VEC3.cross({ a: from, b: Math.abs(from[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0] }),
	)
	return VEC3.rotateAbout({
		p: from,
		axis: VEC3.rotateAbout({ p: side, axis: from, angle: bearing }),
		angle: km / SWELLS.earthKm,
	})
}

function build({
	space,
	crust,
	seed,
	domes,
	coronae,
}: DripVentsParams): DripVents {
	const rng = RNG.makeRng((seed ^ VENT_SALT) >>> 0)
	const cellOf = ([x, y, z]: Vec3) => space.nearest({ x, y, z })
	const sites: VolcanoSite[] = []
	const add = ({ at, small }: AddVentParams) => {
		const cell = cellOf(at)
		sites.push({
			cell,
			kind:
				small || crust.type[cell] === CRUST.TYPE.OCEAN
					? "hotspot"
					: "landHotspot",
			heightKm: MATH.within({
				range: small ? V.islandHeightKm : V.heightKm,
				at: rng(),
			}),
			radiusKm: MATH.within({
				range: small ? V.islandRadiusKm : V.radiusKm,
				at: rng(),
			}),
			ageMyr: 0,
			strike: null,
			floorKm: null,
			active: true,
			supervolcano: false,
		})
	}
	for (const { at, reachKm, island } of domes) {
		add({ at, small: island })
		const extra = island
			? 0
			: Math.min(
					V.maxExtra,
					Math.floor(
						Math.max(0, reachKm - V.extraFromKm) * V.extraPerKm + rng(),
					),
				)
		for (let i = 0; i < extra; i++)
			add({
				at: move({
					from: at,
					bearing: 2 * Math.PI * ((i + rng()) / extra),
					km: reachKm * MATH.within({ range: V.extraReach, at: rng() }),
				}),
				small: false,
			})
	}
	for (const { at, diameterKm } of coronae)
		if (rng() < DRIP_PLUME_CONFIG.coronae.ventChance)
			add({
				at: move({
					from: at,
					bearing: 2 * Math.PI * rng(),
					km: 0.5 * diameterKm,
				}),
				small: true,
			})
	return {
		plumes: {
			plumes: domes.map(({ at, peakKm }, id) => ({
				id,
				key: id,
				p: at,
				cell: cellOf(at),
				plate: -1,
				strength: peakKm,
				trackMyr: 0,
			})),
		},
		sites,
	}
}

export const DRIP_PLUME_VENTS = { build }
