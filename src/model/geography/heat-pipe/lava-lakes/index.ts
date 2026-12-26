import { DISTRIBUTED_OUTLINE } from "@/model/geography/distributed/outline"
import { HEAT_PIPE_CONFIG } from "@/model/geography/heat-pipe/heat-pipe-config"
import type { Vent } from "@/model/geography/heat-pipe/hotspots/types"
import type {
	LakeField,
	LakeFieldParams,
	LakeRimsParams,
	LavaLake,
	PlanLakesParams,
	PlannedLakes,
	PoolParams,
} from "@/model/geography/heat-pipe/lava-lakes/types"
import { UPLIFTED_RIDGES } from "@/model/geography/heat-pipe/ridges"
import { DISCS } from "@/model/geography/lid/discs"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import type { Fold } from "@/model/geography/squishy-lid/folds/types"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const L = HEAT_PIPE_CONFIG.lakes
const S = HEAT_PIPE_CONFIG.shields
const LAKE_SALT = 0xf401
const RAD = Math.PI / 180

function rims({ rng, lake, lanes, inlandAt }: LakeRimsParams): Fold[] {
	const R = L.rim
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const count = Math.round(draw(R.count))
	const { track } = lake
	const middle = TRACKS.at({ track, km: 0.5 * track.lengthKm })
	const longKm = 0.5 * track.lengthKm
	const first = 2 * Math.PI * rng()
	return Array.from({ length: count }, (_, i): Fold | null => {
		const angle = first + (2 * Math.PI * (i + 0.5 * rng())) / count
		const offKm = Math.max(...lake.halfKm) + draw(R.offKm)
		const awayKm = Math.hypot(
			(longKm + offKm) * Math.cos(angle),
			offKm * Math.sin(angle),
		)
		const spoke = WALKS.stride({
			...TRACKS.turned({
				walker: middle,
				angle: Math.atan2(
					offKm * Math.sin(angle),
					(longKm + offKm) * Math.cos(angle),
				),
			}),
			km: awayKm,
		})
		const lengthKm = draw(R.lengthKm)
		if (inlandAt(spoke.at) < 1.5 * R.halfKm[1]) return null
		const tangent = TRACKS.turned({
			walker: spoke,
			angle:
				Math.atan2(
					offKm * Math.cos(angle),
					-(longKm + offKm) * Math.sin(angle),
				) -
				Math.atan2(
					offKm * Math.sin(angle),
					(longKm + offKm) * Math.cos(angle),
				) +
				RAD * R.swayDeg * (2 * rng() - 1),
		})
		return UPLIFTED_RIDGES.ridge({
			track: UPLIFTED_RIDGES.centred({
				middle: tangent,
				lengthKm,
				swing: 0.3 * (2 * rng() - 1),
			}),
			halfKm: draw(R.halfKm),
			flare: [1.2, 0.8],
			peakKm: draw(R.peakKm),
			lane: lanes + i,
		})
	}).filter((fold) => fold !== null)
}

function plan({
	mesh,
	seed,
	inlandKm,
	owner,
	lands,
	beltGapKm,
	ventsAt,
	lanes,
}: PlanLakesParams): PlannedLakes {
	const rng = RNG.makeRng((seed ^ LAKE_SALT) >>> 0)
	const draw = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const nearest = DISCS.nearest(mesh)
	const inlandAt = (at: Vec3) => inlandKm[nearest(at)]
	const barred = (r: number) =>
		beltGapKm[r] < S.beltGapKm || lands[owner[r]]?.role === "belt"
	const wanted = L.counts[Math.floor(rng() * L.counts.length)]
	const cells: number[] = []
	let landKm2 = 0
	for (let r = 0; r < mesh.numRegions; r++) {
		if (inlandKm[r] <= 0) continue
		landKm2 += mesh.regionArea[r] * SWELLS.earthKm ** 2
		if (inlandKm[r] > L.inlandKm[0] && !barred(r)) cells.push(r)
	}
	const out: PlannedLakes = { lakes: [], rims: [], vents: [] }
	if (landKm2 < L.leastLandKm2 || cells.length === 0) return out
	for (let i = 0; i < L.tries && out.lakes.length < wanted; i++) {
		const at = VEC3.at({
			xyz: mesh.r_xyz,
			cell: cells[Math.floor(rng() * cells.length)],
		})
		const lengthKm = draw(L.lengthKm)
		const track = UPLIFTED_RIDGES.centred({
			middle: {
				at,
				along: WALKS.toward({ from: at, to: SWELLS.randomPoint(rng) }),
			},
			lengthKm,
			swing: draw(L.bend) * (rng() < 0.5 ? -1 : 1),
		})
		const halfKm = draw(L.halfKm)
		const clear =
			track.points.every((point) => {
				const cell = nearest(point.at)
				const inland = inlandKm[cell]
				return (
					inland > L.inlandKm[0] &&
					inland < L.inlandKm[1] &&
					!barred(cell) &&
					ventsAt.every(
						(vent) => SWELLS.apartKm({ a: point.at, b: vent }) > L.ventGapKm,
					)
				)
			}) &&
			out.lakes.every(
				(lake) =>
					SWELLS.apartKm({ a: at, b: lake.track.points[0].at }) > L.apartKm,
			)
		if (!clear) continue
		const lake: LavaLake = {
			track,
			halfKm: L.profile.map((share) => share * halfKm),
		}
		out.lakes.push(lake)
		out.rims.push(
			...rims({ rng, lake, lanes: lanes + out.rims.length, inlandAt }),
		)
		const count = Math.max(1, Math.round(lengthKm / L.ventEveryKm))
		out.vents.push(
			...Array.from(
				{ length: count },
				(_, k): Vent => ({
					kind: "lake",
					at: TRACKS.at({ track, km: (lengthKm * (k + 0.5)) / count }).at,
				}),
			),
		)
	}
	return out
}

function field({ mesh, lakes, edge }: LakeFieldParams): LakeField {
	const lakeOf = new Int8Array(mesh.numRegions).fill(-1)
	const core = new Float32Array(mesh.numRegions)
	lakes.forEach(({ track, halfKm }, id) => {
		const { distKm, widthKm } = DISTRIBUTED_OUTLINE.frameStrand({
			mesh,
			strand: { strip: false, track, halfKm },
			reachKm: 3 * Math.max(...halfKm),
		})
		for (let r = 0; r < mesh.numRegions; r++) {
			if (distKm[r] === Infinity) continue
			const reachKm =
				widthKm[r] * (1 + L.edgeShare * edge({ r, km: L.edgeKm, octaves: 3 }))
			if (distKm[r] >= reachKm) continue
			lakeOf[r] = id
			core[r] = 1 - distKm[r] / reachKm
		}
	})
	return { lakeOf, core }
}

function pool({ heightKm, lakeOf, core, lakes }: PoolParams): void {
	lakes.forEach((_, id) => {
		const cells: number[] = []
		for (let r = 0; r < heightKm.length; r++)
			if (lakeOf[r] === id && heightKm[r] > 0) cells.push(r)
		if (cells.length === 0) return
		const level = cells.map((r) => heightKm[r]).sort((a, b) => a - b)[
			Math.floor(L.levelAt * cells.length)
		]
		for (const r of cells)
			heightKm[r] =
				level + L.reliefShare * (heightKm[r] - level) + L.crownKm * core[r]
	})
}

export const LAVA_LAKES = { plan, field, pool }
