import { HEAT_PIPE_CONFIG } from "@/model/geography/heat-pipe/heat-pipe-config"
import type {
	GroupSizeParams,
	Isle,
	IsleField,
	IsleFieldParams,
	PlaceDomesParams,
	PlacedDomes,
	PlaceIslesParams,
} from "@/model/geography/heat-pipe/hotspots/types"
import { DISCS } from "@/model/geography/lid/discs"
import type { DomeForm } from "@/model/geography/lid/domes/types"
import { SWELLS } from "@/model/geography/lid/swells"
import { WALKS } from "@/model/geography/lid/walks"
import { MATH } from "@/model/shared/math/core"
import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { RNG } from "@/model/shared/random/rng"

const H = HEAT_PIPE_CONFIG.hotspots
const S = HEAT_PIPE_CONFIG.shields
const ISLE_SALT = 0xf201
const DOME_SALT = 0xf202
const SPHERE_KM2 = 4 * Math.PI * SWELLS.earthKm ** 2

function place({
	mesh,
	seed,
	inlandKm,
	landCoverage,
	capes,
}: PlaceIslesParams): Isle[] {
	const rng = RNG.makeRng((seed ^ ISLE_SALT) >>> 0)
	const nearest = DISCS.nearest(mesh)
	const pick = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const wanted = ({ range, share }: GroupSizeParams) =>
		Math.round((pick(range) * share) / H.seaShare)
	const budgetKm2 =
		H.landShare * Math.min(landCoverage, 1 - landCoverage) * SPHERE_KM2
	const share = 1 - landCoverage
	const taken = [...capes]
	const isles: Isle[] = []
	let usedKm2 = 0
	const add = (isle: Omit<Isle, "axis" | "stretch">) => {
		isles.push({
			...isle,
			axis: SWELLS.randomPoint(rng),
			stretch: pick(H.stretch),
		})
		if (!isle.drowned) usedKm2 += Math.PI * isle.radiusKm ** 2
	}
	const groups = [
		{ ...H.large, drowned: false, vent: true },
		{ ...H.small, drowned: false, vent: true },
		{ ...H.drowned, peakKm: [0, 0] as const, drowned: true, vent: true },
		{ ...H.bare, peakKm: [0, 0] as const, drowned: true, vent: false },
	]
	for (const { count, radiusKm: sizes, peakKm, drowned, vent } of groups)
		for (let i = wanted({ range: count, share }); i > 0; i--) {
			const at01 = rng()
			const radiusKm = MATH.within({ range: sizes, at: at01 })
			if (!drowned && usedKm2 + Math.PI * radiusKm ** 2 > budgetKm2) continue
			const clearKm = pick(H.clearKm)
			let best: Vec3 | null = null
			let most = 0
			for (let k = 0, seen = 0; k < H.tries && seen < H.looks; k++) {
				const at = SWELLS.randomPoint(rng)
				if (inlandKm[nearest(at)] > -radiusKm - clearKm) continue
				const room = taken.reduce(
					(least, other) =>
						Math.min(least, SWELLS.apartKm({ a: at, b: other })),
					Infinity,
				)
				if (room < H.apartKm) continue
				seen++
				if (room <= most) continue
				most = room
				best = at
			}
			if (!best) continue
			taken.push(best)
			add({
				at: best,
				radiusKm,
				drowned,
				vent,
				peakKm: MATH.within({ range: peakKm, at: at01 }),
			})
			if (drowned || rng() > H.mate.chance) continue
			const mateKm = pick(H.mate.radiusKm)
			add({
				at: WALKS.move({
					from: best,
					bearing: 2 * Math.PI * rng(),
					km: radiusKm + mateKm + pick(H.mate.gapKm),
				}),
				radiusKm: mateKm,
				drowned: false,
				vent: false,
				peakKm: 0,
			})
		}
	return isles
}

function field({ mesh, isles, edge }: IsleFieldParams): IsleField {
	const n = mesh.numRegions
	const inlandKm = new Float32Array(n).fill(-Infinity)
	const roomKm = new Float32Array(n)
	const nearest = DISCS.nearest(mesh)
	for (const { at, axis, stretch, radiusKm, drowned } of isles) {
		const along = VEC3.unit(VEC3.cross({ a: at, b: axis }))
		const across = VEC3.cross({ a: at, b: along })
		for (const { region: r, km } of DISCS.gather({
			mesh,
			region: nearest(at),
			reachKm: H.reachKm,
		})) {
			const p = VEC3.at({ xyz: mesh.r_xyz, cell: r })
			const u = VEC3.dot({ a: p, b: along })
			const v = VEC3.dot({ a: p, b: across })
			const flat = Math.hypot(u, v) || 1
			const longKm =
				km *
				Math.hypot(
					u / flat / Math.sqrt(stretch),
					(v / flat) * Math.sqrt(stretch),
				)
			const inside =
				(drowned ? 0 : radiusKm) +
				H.edgeShare *
					radiusKm *
					edge({ r, km: H.edgeKm * radiusKm, octaves: 4 }) -
				longKm
			const inland = drowned
				? Math.min(-H.drownedKm, -H.drownedKm + H.steep * (radiusKm + inside))
				: inside > 0
					? inside
					: H.steep * inside
			if (inland <= inlandKm[r]) continue
			inlandKm[r] = inland
			roomKm[r] = radiusKm
		}
	}
	return { inlandKm, roomKm }
}

function domes({
	mesh,
	seed,
	inlandKm,
	owner,
	lands,
	beltGapKm,
	taken: placed,
}: PlaceDomesParams): PlacedDomes {
	const rng = RNG.makeRng((seed ^ DOME_SALT) >>> 0)
	const pick = (range: readonly [number, number]) =>
		MATH.within({ range, at: rng() })
	const taken = [...placed]
	const groups = lands.map((): number[] => [])
	const areaKm2 = lands.map(() => 0)
	for (let r = 0; r < mesh.numRegions; r++) {
		if (owner[r] < 0 || beltGapKm[r] < S.beltGapKm || inlandKm[r] <= 0) continue
		if (lands[owner[r]].role === "belt") continue
		areaKm2[owner[r]] += mesh.regionArea[r] * SWELLS.earthKm ** 2
		if (inlandKm[r] > S.inlandKm[0]) groups[owner[r]].push(r)
	}
	const out: PlacedDomes = { domes: [], vents: [] }
	const add = ({ at, reachKm, peakKm }: Omit<DomeForm, "axis" | "stretch">) => {
		taken.push(at)
		out.vents.push({ at, kind: "landHotspot" })
		out.domes.push({
			at,
			axis: SWELLS.randomPoint(rng),
			stretch: pick(S.stretch),
			reachKm,
			peakKm,
		})
	}
	groups.forEach((cells, id) => {
		if (cells.length === 0) return
		const vigour = pick(S.vigour)
		const wanted = Math.max(1, Math.round(areaKm2[id] / S.landKm2))
		for (let i = 0; i < wanted; i++) {
			const shape = i === 0 ? S.leadKm : S.restKm
			let best = -1
			let most = 0
			for (let k = 0, seen = 0; k < S.tries && seen < S.looks; k++) {
				const r = cells[Math.floor(rng() * cells.length)]
				const at = VEC3.at({ xyz: mesh.r_xyz, cell: r })
				const room = taken.reduce(
					(least, other) =>
						Math.min(least, SWELLS.apartKm({ a: at, b: other })),
					Infinity,
				)
				if (room < S.apartKm) continue
				seen++
				const merit =
					Math.min(S.inlandKm[1], inlandKm[r]) + Math.min(S.roomKm, room)
				if (merit <= most) continue
				most = merit
				best = r
			}
			if (best < 0) return
			add({
				at: VEC3.at({ xyz: mesh.r_xyz, cell: best }),
				peakKm: vigour * pick(shape.peakKm),
				reachKm: Math.min(
					pick(shape.reachKm),
					S.leastReachKm + S.reachPerInland * inlandKm[best],
				),
			})
		}
	})
	for (const at of lands.flatMap(({ capes }) => capes))
		add({ at, peakKm: pick(S.capeKm.peakKm), reachKm: pick(S.capeKm.reachKm) })
	return out
}

export const HOTSPOTS = { place, field, domes }
