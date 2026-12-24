import type { VolcanoSite } from "@/model/geography/terrain/volcano-edifices/types"
import type { YoungVentsParams } from "@/model/geography/young/vents/types"
import { YOUNG_CONFIG } from "@/model/geography/young/young-config"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const V = YOUNG_CONFIG.volcano
const EARTH_KM = YOUNG_CONFIG.referenceRadiusKm
const VENT_SALT = 0x73c1

function sites({ space, seed, belt, basins }: YoungVentsParams): VolcanoSite[] {
	const rng = RNG.makeRng((seed ^ VENT_SALT) >>> 0)
	const draw = (range: readonly [number, number]) =>
		range[0] + (range[1] - range[0]) * rng()
	const move = ({ from, axis, km }: { from: Vec3; axis: Vec3; km: number }) => {
		const p = VEC3.rotateAbout({ p: from, axis, angle: km / EARTH_KM })
		return space.nearest({ x: p[0], y: p[1], z: p[2] })
	}
	const out: VolcanoSite[] = []
	const add = ({
		cell,
		kind,
		heightKm,
		radiusKm,
		strike,
	}: Pick<VolcanoSite, "cell" | "kind" | "heightKm" | "radiusKm" | "strike">) =>
		out.push({
			cell,
			kind,
			heightKm,
			radiusKm,
			strike,
			ageMyr: 0,
			floorKm: null,
			active: true,
			supervolcano: false,
		})
	let path = -1
	let nextKm = 0
	for (const point of belt.points) {
		if (point.path !== path) {
			path = point.path
			nextKm = draw(V.riftSpacingKm)
		}
		if (point.alongKm < nextKm) continue
		nextKm = point.alongKm + draw(V.riftSpacingKm)
		if (point.strength < 0.3) continue
		add({
			cell: move({
				from: point.at,
				axis: point.along,
				km: V.riftOffsetKm * (2 * rng() - 1),
			}),
			kind: "rift",
			heightKm: draw(V.riftHeightKm),
			radiusKm: draw(V.riftRadiusKm),
			strike: point.along,
		})
	}
	for (const basin of basins) {
		const tangent = VEC3.unit(
			VEC3.cross({
				a: basin.at,
				b: Math.abs(basin.at[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0],
			}),
		)
		const count =
			1 +
			V.ringVents[0] +
			Math.floor((V.ringVents[1] - V.ringVents[0] + 1) * rng())
		for (let i = 0; i < count; i++) {
			const ring =
				i === 0
					? 0
					: YOUNG_CONFIG.basins.rings[i % YOUNG_CONFIG.basins.rings.length]
			add({
				cell: move({
					from: basin.at,
					axis: VEC3.rotateAbout({
						p: tangent,
						axis: basin.at,
						angle: 2 * Math.PI * ((i + rng()) / count),
					}),
					km: 0.5 * basin.diameterKm * ring,
				}),
				kind: "hotspot",
				heightKm: draw(V.ringHeightKm),
				radiusKm: draw(V.ringRadiusKm),
				strike: null,
			})
		}
	}
	return out
}

export const YOUNG_VENTS = { sites }
