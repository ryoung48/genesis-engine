import type {
	BackParams,
	CellParams,
	Knot,
	Located,
	LocateParams,
	March,
	MarchParams,
	TimedParams,
	TraceParams,
	VoyageParams,
} from "@/model/history/record/campaign/march/types"
import { STATE_CLOCK } from "@/model/history/sim/engine/state/clock"
import { TECH_EFFECTS } from "@/model/history/sim/engine/tech-effects"
import { VEC3 } from "@/model/shared/math/vec3"
import { SPREAD } from "@/model/shared/spread"

// How long a clash stays on the map.
const holdMs = 30 * STATE_CLOCK.dayMs

function seat({ geometry, province }: CellParams): number {
	return geometry.seeds[province]
}

// The water cell ships lie in off a province; its seat when it has no harbour.
function harbour({ geometry, province }: CellParams): number {
	const cell = geometry.ports[province] ?? -1
	return cell >= 0 ? cell : seat({ geometry, province })
}

// One province back from a site toward a capital.
function back({ site, capital, geometry: g, leave, open }: BackParams): number {
	const vec = (province: number) =>
		VEC3.at({ xyz: g.mesh.r_xyz, cell: g.seeds[province] })
	const at = vec(site)
	const home = capital >= 0 ? vec(capital) : at
	let best = site
	let bestDot = leave ? Number.NEGATIVE_INFINITY : VEC3.dot({ a: at, b: home })
	for (let i = g.adjOffset[site]; i < g.adjOffset[site + 1]; i++) {
		if (!g.landLink[i] || !open(g.adjList[i])) continue
		const d = VEC3.dot({ a: vec(g.adjList[i]), b: home })
		if (d > bestDot) {
			bestDot = d
			best = g.adjList[i]
		}
	}
	return best
}

function trace({ geometry, from, to, medium }: TraceParams): number[] | null {
	if (from === to) return [from]
	const key = `${medium}:${from}:${to}`
	const known = geometry.paths.get(key)
	if (known !== undefined) return known
	const { mesh, isLand, planetRadiusKm } = geometry
	const dist = new Float64Array(isLand.length).fill(Number.POSITIVE_INFINITY)
	const previous = new Map<number, number>()
	dist[from] = 0
	let arrived = false
	SPREAD.km({
		mesh,
		radiusKm: planetRadiusKm,
		dist,
		maxKm: Number.POSITIVE_INFINITY,
		canEnter: ({ to: cell }) =>
			!arrived &&
			(cell === to ||
				medium === "any" ||
				(isLand[cell] === 1) === (medium === "land")),
		onReach: ({ from: cell, to: next }) => {
			previous.set(next, cell)
			arrived = arrived || next === to
		},
	})
	let path: number[] | null = null
	if (arrived) {
		path = [to]
		for (let cell = to; cell !== from; ) {
			cell = previous.get(cell) as number
			path.push(cell)
		}
		path.reverse()
	}
	geometry.paths.set(key, path)
	return path
}

function timed({ geometry, cells, techLevel }: TimedParams): March {
	const { mesh, isLand, planetRadiusKm } = geometry
	const knots: Knot[] = [
		{ cell: cells[0], day: 0, afloat: isLand[cells[0]] !== 1 },
	]
	let day = 0
	for (let i = 1; i < cells.length; i++) {
		const [from, to] = [cells[i - 1], cells[i]]
		if (from === to) continue
		const afloat = isLand[to] !== 1
		const boarding = afloat !== knots[knots.length - 1].afloat
		if (boarding) {
			day += afloat ? TECH_EFFECTS.loadingDays : TECH_EFFECTS.landingDays
			knots.push({ cell: from, day, afloat: !afloat })
		}
		const distanceKm = VEC3.greatCircleKm({
			a: VEC3.at({ xyz: mesh.r_xyz, cell: from }),
			b: VEC3.at({ xyz: mesh.r_xyz, cell: to }),
			radiusKm: planetRadiusKm,
		})
		day +=
			afloat || boarding
				? TECH_EFFECTS.sailDays({ distanceKm, techLevel })
				: TECH_EFFECTS.marchDays({ distanceKm, techLevel })
		knots.push({ cell: to, day, afloat })
	}
	return { knots, days: day }
}

function joined(parts: (number[] | null)[]): number[] | null {
	const cells: number[] = []
	for (const part of parts) {
		if (part === null) return null
		cells.push(...part)
	}
	return cells
}

function plan({
	geometry,
	from,
	to,
	aboard,
	crossing,
	offshore,
	techLevel,
}: MarchParams): March {
	const start = aboard
		? harbour({ geometry, province: from })
		: seat({ geometry, province: from })
	const end = offshore
		? harbour({ geometry, province: to })
		: seat({ geometry, province: to })
	const crossed =
		crossing && !aboard
			? joined([
					trace({
						geometry,
						from: start,
						to: seat({ geometry, province: crossing.embark }),
						medium: "land",
					}),
					trace({
						geometry,
						from: seat({ geometry, province: crossing.embark }),
						to: harbour({ geometry, province: crossing.embark }),
						medium: "land",
					}),
					trace({
						geometry,
						from: harbour({ geometry, province: crossing.embark }),
						to: harbour({ geometry, province: crossing.landing }),
						medium: "sea",
					}),
					offshore
						? []
						: trace({
								geometry,
								from: harbour({ geometry, province: crossing.landing }),
								to: end,
								medium: "land",
							}),
				])
			: null
	const cells = crossed ??
		trace({ geometry, from: start, to: end, medium: "land" }) ??
		trace({ geometry, from: start, to: end, medium: "any" }) ?? [start, end]
	return timed({ geometry, cells, techLevel })
}

// Null when the two cells do not share a sea.
function voyage({ geometry, from, to, techLevel }: VoyageParams): March | null {
	const cells = trace({ geometry, from, to, medium: "sea" })
	return cells && timed({ geometry, cells, techLevel })
}

function locate({ geometry, march, day }: LocateParams): Located {
	const { knots } = march
	const at = (cell: number) => VEC3.at({ xyz: geometry.mesh.r_xyz, cell })
	const next = knots.findIndex((knot) => knot.day > day)
	if (next <= 0) {
		const last = next === 0 ? knots[0] : knots[knots.length - 1]
		return { position: at(last.cell), afloat: last.afloat }
	}
	const [from, to] = [knots[next - 1], knots[next]]
	return {
		position: VEC3.slerp({
			from: at(from.cell),
			to: at(to.cell),
			fraction: (day - from.day) / (to.day - from.day),
		}),
		afloat: from.cell === to.cell ? to.afloat : from.afloat || to.afloat,
	}
}

export const MARCH = { holdMs, seat, harbour, back, plan, voyage, locate }
