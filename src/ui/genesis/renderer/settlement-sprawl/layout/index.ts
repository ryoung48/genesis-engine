import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { HASH } from "@/model/shared/random/hash"
import { uiParchment } from "@/ui/components/tokens"
import { BLOCKS } from "@/ui/genesis/renderer/settlement-sprawl/layout/blocks"
import { CIRCUIT } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit"
import { COUNTRY } from "@/ui/genesis/renderer/settlement-sprawl/layout/country"
import { ENTRIES } from "@/ui/genesis/renderer/settlement-sprawl/layout/entries"
import { LANDMARKS } from "@/ui/genesis/renderer/settlement-sprawl/layout/landmarks"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import { SITE } from "@/ui/genesis/renderer/settlement-sprawl/layout/site"
import type {
	ApproachParams,
	EnterParams,
	JoinParams,
	LayoutParams,
	Plan,
	PlannedClearing,
	PopulationParams,
	RunEntriesParams,
	Spot,
	TownLayout,
	WalledParams,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import { WATERFRONT } from "@/ui/genesis/renderer/settlement-sprawl/layout/waterfront"

const { house } = uiParchment.sprawl
const wallStyle = uiParchment.walls
const FEWEST = 6
const MOST = 300
const CHANNEL = 11
/** A wall stands this far outside the plain edge of its town, in house widths. */
const WALL_MARGIN = 0.9
/** How far anything drawn for a town reaches from its marker, against its radius and beyond that. */
const FARTHEST = { times: 2.6, plus: 8 }
/** Towns with less radius than this, in house widths, have no quay or bridge. */
const QUAY_FROM = 2.4
const OUTLIER_SPACING = 0.5
/** Ray that leads straight down the view. */
const SOUTH = (SITE.rays * 3) / 4
/** Radius from which a town with one road has a second gate across from it. */
const SECOND_GATE_FROM = 3.6
const INNER_SIDES = 9
const NAME_WIDTH = 5.4
const NAME_HEIGHT = 1.1

/** Radius of the built-up part of a town, in house widths. */
function houses({ population }: PopulationParams): number {
	const count = Math.min(
		MOST,
		Math.max(FEWEST, Math.round(5 * (Math.max(0, population) / 1000) ** 0.55)),
	)
	return 0.5 * Math.sqrt(count) + 0.4
}

/** Radius of the built-up part of a town, in radians. */
function radius({ population }: PopulationParams): number {
	return house * houses({ population })
}

/** Farthest ground that laying out a town may ask about, in radians. */
function farthest({ population }: PopulationParams): number {
	return house * (FARTHEST.times * houses({ population }) + FARTHEST.plus)
}

function isWalled({ isCapital, population, techLevel }: WalledParams): boolean {
	if (techLevel >= wallStyle.untilTechLevel) return false
	return population >= (isCapital ? wallStyle.capitalFrom : wallStyle.townFrom)
}

function addStreet({ plan, from, heading }: ApproachParams): void {
	const path = PLANE.bend({
		from,
		to: [from[0] + heading[0], from[1] + heading[1]],
		bow: 0.3 * (plan.roll() - 0.5),
	})
	plan.streets.push(path)
	// Open towns are strung along the road itself.
	plan.ways.push({
		kind: plan.town.walled ? "street" : "road",
		path,
		outlying: false,
	})
}

/** A street from a place on the edge in to the market. */
function enter({ plan, from }: EnterParams): void {
	const [x, y] = plan.site.centre
	addStreet({ plan, from, heading: [x - from[0], y - from[1]] })
}

/** Ties a road of the country around to the way into the town. */
function join({ plan, entry, at, skip }: JoinParams): void {
	plan.roadEnds.push({
		id: entry.id,
		along: entry.along + entry.out * skip,
		out: entry.out,
		at,
	})
	const path = [at, ...entry.path.slice(skip)]
	if (path.length > 1) plan.roads.push(path)
}

/** Raises the land side of a town, or only leaves openings in it where the town has no wall. */
function enclose({ plan, run, entries }: RunEntriesParams): void {
	const { outline, town, roll, radius } = plan
	const spare = run.closed
		? SOUTH
		: run.rays[Math.floor(run.rays.length * (0.35 + 0.3 * roll()))]
	const rays = entries.length ? entries.map(({ ray }) => ray) : [spare]
	if (run.closed && entries.length === 1 && radius > SECOND_GATE_FROM)
		rays.push((rays[0] + SITE.rays / 2) % SITE.rays)
	const sides = CIRCUIT.corners({
		outline,
		run: CIRCUIT.unwind({ run, rays }),
		wanted: rays.map((ray) => CIRCUIT.edge({ outline, ray })),
		roll,
	})
	if (town.walled) CIRCUIT.settle({ outline, sides })
	const gates: TownPoint[] = []
	for (const { from, to, gate } of sides) {
		const [x] = PLANE.heading([from, to])
		if (town.walled)
			plan.ways.push({
				kind: x > 0 ? "wall" : "farWall",
				path: [from, to],
				outlying: false,
			})
		if (!gate) continue
		const middle = PLANE.between({ from, to, share: 0.5 })
		gates.push(middle)
		if (town.walled)
			plan.marks.push({
				foot: middle,
				kind: Math.abs(x) > 0.5 ? "gate" : "spire",
				size: 1.25,
				outlying: false,
			})
		enter({ plan, from: middle })
	}
	for (const entry of entries) {
		if (!gates.length) break
		const at = gates.reduce((best, gate) =>
			PLANE.length([gate, entry.at]) < PLANE.length([best, entry.at])
				? gate
				: best,
		)
		// Past the gate itself, so that the road does not double back to it.
		const reach = PLANE.length([at, entry.at]) + 0.4
		const skip = entry.path.findIndex(
			(point) => PLANE.length([point, at]) >= reach,
		)
		join({ plan, entry, at, skip: Math.max(0, skip) })
	}
	if (!town.walled) return
	sides.forEach(({ from, to }, k) => {
		const last = k === sides.length - 1
		for (const foot of last && !run.closed ? [from, to] : [from]) {
			// The towers where a wall meets the water stand taller than the rest.
			const atWater = !run.closed && (foot === sides[0].from || foot === to)
			plan.marks.push({
				foot,
				kind: atWater ? "spire" : "turret",
				size: atWater ? 1.3 : 1,
				outlying: false,
			})
		}
	})
}

function embank({ plan, run, entries }: RunEntriesParams): void {
	const bridge = WATERFRONT.build({
		plan,
		run,
		toward: entries[0]?.at ?? null,
	})
	if (!bridge) {
		enter({
			plan,
			from: CIRCUIT.edge({
				outline: plan.outline,
				ray: run.rays[run.rays.length >> 1],
			}),
		})
		for (const entry of entries) join({ plan, entry, at: entry.at, skip: 0 })
		return
	}
	const { from, to } = bridge
	enter({ plan, from })
	for (const entry of entries) {
		// The road starts again beyond the water, clear of the end of the bridge.
		const wet = entry.path.findIndex((point) => plan.site.probe(point) === null)
		const ashore = entry.path.findIndex(
			(point, k) =>
				k > wet &&
				plan.site.probe(point) !== null &&
				PLANE.length([point, from]) > PLANE.length([to, from]) + 0.5,
		)
		join({ plan, entry, at: to, skip: Math.max(0, ashore) })
	}
	if (plan.town.walled)
		plan.marks.push({
			foot: PLANE.step({
				from,
				heading: PLANE.heading([from, to]),
				length: -0.2,
			}),
			kind: "spire",
			size: 1.2,
			outlying: false,
		})
}

/** Keeps the wall of an earlier, smaller town around the middle of a large city, with a gate on each street. */
function addInnerWall(plan: Plan): void {
	const { site, outline, streets, roll } = plan
	const share = 0.48 + 0.08 * roll()
	const spun = Math.floor(roll() * SITE.rays)
	const corners = Array.from({ length: INNER_SIDES }, (_, k) => {
		const ray =
			(spun + Math.round((SITE.rays * (k + 0.4 * roll())) / INNER_SIDES)) %
			SITE.rays
		return PLANE.between({
			from: site.centre,
			to: CIRCUIT.edge({ outline, ray }),
			share: share * (0.92 + 0.16 * roll()),
		})
	})
	corners.push(corners[0])
	plan.innerWall = corners
	for (let side = 1; side < corners.length; side++) {
		const [from, to] = [corners[side - 1], corners[side]]
		plan.ways.push({
			kind: to[0] > from[0] ? "wall" : "farWall",
			path: [from, to],
			outlying: false,
		})
		plan.marks.push({ foot: from, kind: "turret", size: 0.85, outlying: false })
		for (const street of streets) {
			const foot = PLANE.crossing({ path: street, from, to })
			if (foot)
				plan.marks.push({
					foot: [foot[0], foot[1] - 0.05],
					kind: "spire",
					size: 1.1,
					outlying: false,
				})
		}
	}
}

/** Keeps a strip of ground over the town clear for its name. */
function addNameplate(plan: Plan): void {
	const { outline, site, town } = plan
	const tops = outline.reaches
		.map((_, ray) => CIRCUIT.edge({ outline, ray }))
		.filter(([across]) => Math.abs(across - site.centre[0]) < NAME_WIDTH / 2)
		.map(([, up]) => up)
	plan.nameplate = {
		foot: [
			site.centre[0],
			Math.max(site.centre[1], ...tops) + (town.walled ? 0.75 : 0.3),
		],
		width: NAME_WIDTH,
		height: NAME_HEIGHT,
	}
}

/** Picks out enough of the drawings beyond the town for circles around them to take in the rest, and the ground under its name. */
function outliers({ marks, nameplate }: Plan): PlannedClearing[] {
	const { foot, height } = nameplate
	const picked: PlannedClearing[] = [-1, 0, 1].map((side) => ({
		at: [foot[0] + side * NAME_WIDTH * 0.3, foot[1] + height / 2],
		reach: 0.9,
	}))
	for (const { foot, size, outlying } of marks) {
		const at: TownPoint = [foot[0], foot[1] + 0.25 * size]
		const reach = 0.62 * size
		if (
			outlying &&
			picked.every(
				(other) =>
					PLANE.length([other.at, at]) > other.reach - reach + OUTLIER_SPACING,
			)
		)
			picked.push({ at, reach: reach + OUTLIER_SPACING })
	}
	return picked
}

/** Lays out one town the way old towns grew: streets from its gates to a market and church, rows of houses between them, and a wall or a waterfront around. The same town always gets the same plan. */
function layout({ town, ground, roads }: LayoutParams): TownLayout {
	let salt = 0
	const roll = () =>
		HASH.unit({ seed: town.seed, channel: CHANNEL, salt: salt++ })
	const east = VEC3.unit(VEC3.cross({ a: town.pole, b: town.at }))
	const north = VEC3.cross({ a: town.at, b: east })
	const pointAt = ([across, up]: TownPoint): Vec3 => {
		const [x, y] = [(across * house) / town.stretch, up * house]
		return VEC3.unit([
			town.at[0] + x * east[0] + y * north[0],
			town.at[1] + x * east[1] + y * north[1],
			town.at[2] + x * east[2] + y * north[2],
		])
	}
	const probe = (point: TownPoint) => ground.heightAt(pointAt(point))
	const size = houses(town) + (town.walled ? WALL_MARGIN : 0)
	const site = SITE.survey({ dry: ground.dry, probe, radius: size })
	const planeOf = (at: Vec3): TownPoint => [
		(VEC3.dot({ a: at, b: east }) * town.stretch) / house,
		VEC3.dot({ a: at, b: north }) / house,
	]
	const passing = roads.map(({ points, ...road }) => ({
		...road,
		path: points.map(planeOf),
	}))
	const pulls = passing.flatMap(({ path }) =>
		path
			.filter((_, k) => k % 3 === 0)
			.map(
				(point): TownPoint => [
					point[0] - site.centre[0],
					point[1] - site.centre[1],
				],
			)
			.filter((off) => Math.abs(PLANE.spread(off) - size) < 1.2)
			.map(PLANE.angle),
	)
	const outline = CIRCUIT.trace({ site, radius: size, pulls, roll })
	const plan: Plan = {
		town,
		site,
		outline,
		roll,
		radius: size,
		entries: ENTRIES.find({ outline, roads: passing }),
		streets: [],
		roads: [],
		innerWall: [],
		nameplate: { foot: [0, 0], width: 0, height: 0 },
		roadEnds: [],
		marks: [],
		ways: [],
	}
	for (const run of outline.runs) {
		const entries = plan.entries.filter(({ ray }) => run.rays.includes(ray))
		if (!run.wet) enclose({ plan, run, entries })
		else if (size >= QUAY_FROM) embank({ plan, run, entries })
		else
			for (const entry of entries) join({ plan, entry, at: entry.at, skip: 0 })
	}
	if (town.walled && town.population >= wallStyle.innerFrom) addInnerWall(plan)
	addNameplate(plan)
	BLOCKS.fill({ plan, yards: LANDMARKS.build(plan) })
	for (const path of plan.roads) BLOCKS.ribbon({ plan, path })
	COUNTRY.settle(plan)
	const level = probe(site.centre) ?? 0
	const spot = (point: TownPoint): Spot => ({
		at: pointAt(point),
		elevation: probe(point) ?? level,
	})
	return {
		houses: plan.marks.map(({ foot, kind, size, outlying }) => ({
			...spot(foot),
			kind,
			size,
			outlying,
		})),
		ways: plan.ways.flatMap(({ kind, path, outlying }) => {
			const spots = path.map(spot)
			return spots
				.slice(1)
				.map((to, k) => ({ kind, from: spots[k], to, outlying }))
		}),
		heart: spot(site.centre),
		reach: house * (Math.max(...outline.reaches) + 0.6),
		names: [
			plan.nameplate.foot,
			[
				plan.nameplate.foot[0],
				Math.min(
					...outline.reaches.map((_, ray) => CIRCUIT.edge({ outline, ray })[1]),
				) -
					NAME_HEIGHT -
					0.3,
			] as const,
		].map((foot) => ({
			shift: [foot[0] * house, foot[1] * house],
			spots: [-0.5, 0, 0.5].map(
				(side) =>
					spot([foot[0] + side * NAME_WIDTH, foot[1] + NAME_HEIGHT / 2]).at,
			),
		})),
		covers: ({ at, margin }) =>
			CIRCUIT.depth({ outline, point: planeOf(at) }) > -margin,
		outliers: outliers(plan).map(({ at, reach }) => ({
			...spot(at),
			reach: reach * house,
		})),
		roadEnds: plan.roadEnds.map(({ at, ...end }) => ({
			...end,
			spot: spot(at),
		})),
	}
}

export const SPRAWL_LAYOUT = { radius, farthest, isWalled, layout }
