import { DEFORMABLE_CONFIG } from "@/model/geography/deformable-lid/deformable-config"
import type {
	AddVentParams,
	PlanVentsParams,
	RaiseShoalsParams,
	ScatterParams,
	Vent,
	VentSitesParams,
} from "@/model/geography/deformable-lid/vents/types"
import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import type { VolcanoSite } from "@/model/geography/terrain/volcano-edifices/types"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import { RNG } from "@/model/shared/random/rng"

const V = DEFORMABLE_CONFIG.vents
const PLACE_SALT = 0x6d41
const SITE_SALT = 0x6d42

function plan({
	mesh,
	seed,
	inlandKm,
	crest,
	heading,
	rings,
	coronae,
}: PlanVentsParams): Vent[] {
	const rng = RNG.makeRng((seed ^ PLACE_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const vents: Vent[] = []
	const pick = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const add = ({ at, size }: AddVentParams) => {
		const region = nearest(at)
		const sea = inlandKm[region] <= 0
		const longKm = size * pick(V.shoal.longKm)
		vents.push({
			at,
			region,
			kind: sea ? "hotspot" : "landHotspot",
			shoal: sea
				? {
						along: VEC3.at({ xyz: heading, cell: region }),
						longKm,
						wideKm: longKm * pick(V.shoal.wideShare),
						topKm: pick(V.shoal.topKm),
						curve: pick(V.shoal.curve),
					}
				: null,
		})
	}
	for (const { at, radiusKm, islet } of coronae) {
		add({ at: islet.at, size: islet.radiusKm / V.isletKm })
		const count = Math.round(pick(V.rimCount))
		for (let i = 0; i < count; i++)
			add({
				at: WALKS.move({
					from: at,
					bearing: 2 * Math.PI * rng(),
					km: radiusKm * pick(V.rimAt),
				}),
				size: V.rimSize,
			})
	}
	const scatter = ({ wanted, apartKm, allowed, merit }: ScatterParams) => {
		for (let i = 0; i < wanted; i++) {
			const spots = Array.from({ length: V.tries }, () => {
				const at = SWELLS.randomPoint(rng)
				return { at, region: nearest(at) }
			}).filter(
				({ at, region }) =>
					allowed(region) &&
					vents.every(
						(vent) => SWELLS.apartKm({ a: at, b: vent.at }) > apartKm,
					),
			)
			if (spots.length === 0) return
			add({
				at: spots
					.slice(0, V.looks)
					.reduce((best, spot) =>
						merit(spot.region) > merit(best.region) ? spot : best,
					).at,
				size: 1,
			})
		}
	}
	let landKm2 = 0
	for (let r = 0; r < mesh.numRegions; r++)
		if (inlandKm[r] > 0) landKm2 += mesh.regionArea[r] * SWELLS.earthKm ** 2
	const seaKm2 = 4 * Math.PI * SWELLS.earthKm ** 2 - landKm2
	scatter({
		wanted: Math.round(landKm2 / V.landKm2),
		apartKm: V.landApartKm,
		allowed: (r) => inlandKm[r] > V.inlandKm,
		merit: (r) => crest[r],
	})
	scatter({
		wanted: Math.round(seaKm2 / V.seaKm2),
		apartKm: V.seaApartKm,
		allowed: (r) => inlandKm[r] < -V.offshoreKm && rings.t[r] > V.clearOfRing,
		merit: () => 0,
	})
	return vents
}

function raise({ mesh, vents, streak, heightKm }: RaiseShoalsParams): void {
	for (const { at, region, shoal } of vents) {
		if (!shoal) continue
		const { along, longKm, wideKm, topKm, curve } = shoal
		const side = VEC3.cross({ a: at, b: along })
		for (const { region: r } of DISCS.gather({
			mesh,
			region,
			reachKm: V.shoal.reach * longKm,
		})) {
			const p = VEC3.at({ xyz: mesh.r_xyz, cell: r })
			const u = (SWELLS.earthKm * VEC3.dot({ a: p, b: along })) / longKm
			const v =
				(SWELLS.earthKm * VEC3.dot({ a: p, b: side }) -
					curve * longKm * u * u) /
				wideKm
			const t = Math.max(0, Math.hypot(u, v) + V.shoal.ragged * streak[r])
			heightKm[r] +=
				Math.max(0, topKm - V.shoal.fallKm * t ** 1.5 - heightKm[r]) *
				MATH.ramp({ range: V.shoal.fade, x: t })
		}
	}
}

function sites({ space, seed, vents }: VentSitesParams): VolcanoSite[] {
	const rng = RNG.makeRng((seed ^ SITE_SALT) >>> 0)
	return vents.map(({ at, kind }): VolcanoSite => {
		const sea = kind === "hotspot"
		return {
			cell: space.nearest({ x: at[0], y: at[1], z: at[2] }),
			kind,
			heightKm: MATH.within({
				range: sea ? V.cone.seaHeightKm : V.cone.landHeightKm,
				at: rng(),
			}),
			radiusKm: MATH.within({
				range: sea ? V.cone.seaRadiusKm : V.cone.landRadiusKm,
				at: rng(),
			}),
			ageMyr: 0,
			strike: null,
			floorKm: null,
			active: true,
			supervolcano: false,
		}
	})
}

export const DEFORMABLE_VENTS = { plan, raise, sites }
