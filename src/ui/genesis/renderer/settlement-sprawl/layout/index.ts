import { VEC3 } from "@/model/shared/math/vec3"
import { HASH } from "@/model/shared/random/hash"
import { uiParchment } from "@/ui/components/tokens"
import { BLOCKS } from "@/ui/genesis/renderer/settlement-sprawl/layout/blocks"
import { CANALS } from "@/ui/genesis/renderer/settlement-sprawl/layout/canals"
import { CIRCUIT } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit"
import { COUNTRY } from "@/ui/genesis/renderer/settlement-sprawl/layout/country"
import { ENTRIES } from "@/ui/genesis/renderer/settlement-sprawl/layout/entries"
import type { Entry } from "@/ui/genesis/renderer/settlement-sprawl/layout/entries/types"
import { FORM } from "@/ui/genesis/renderer/settlement-sprawl/layout/form"
import type { Form } from "@/ui/genesis/renderer/settlement-sprawl/layout/form/types"
import { HILL } from "@/ui/genesis/renderer/settlement-sprawl/layout/hill"
import { LANDMARKS } from "@/ui/genesis/renderer/settlement-sprawl/layout/landmarks"
import { LANES } from "@/ui/genesis/renderer/settlement-sprawl/layout/lanes"
import { MONUMENTS } from "@/ui/genesis/renderer/settlement-sprawl/layout/monuments"
import { MOUNTAIN } from "@/ui/genesis/renderer/settlement-sprawl/layout/mountain"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import { SITE } from "@/ui/genesis/renderer/settlement-sprawl/layout/site"
import type {
	ApproachParams,
	Draft,
	DraftParams,
	EmbankParams,
	EnterParams,
	FinishParams,
	GroundPlanParams,
	HandOverParams,
	InnerCornersParams,
	JoinParams,
	LandingParams,
	LayoutParams,
	Plan,
	PlannedClearing,
	PopulationParams,
	QuarterParams,
	RunEntriesParams,
	ShareOutParams,
	Spot,
	TownLayout,
	TownSite,
	WalledParams,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import { WATERFRONT } from "@/ui/genesis/renderer/settlement-sprawl/layout/waterfront"
import type { Crossing } from "@/ui/genesis/renderer/settlement-sprawl/layout/waterfront/types"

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
/** Space between the clearings along an aqueduct. */
const ARCH_STEP = 0.9
/** Ray that leads straight down the view. */
const SOUTH = (SITE.rays * 3) / 4
/** Radius from which a town with one road has a second gate across from it. */
const SECOND_GATE_FROM = 3.6
const INNER_SIDES = 9
const HALVES_APART = 0.4
/** Ground that a planned town needs between its inner and outer walls. */
const INNER_ROOM = 1.1
/** A gate in a side of wall as steep as this up the view has no towers beside it. */
const STEEP = 0.35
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
		bow: plan.lattice ? 0 : 0.3 * (plan.roll() - 0.5),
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
	const { hill, market } = plan
	const path = hill ? HILL.around({ hill, from }) : [from, market]
	for (let k = 1; k < path.length; k++)
		addStreet({
			plan,
			from: path[k - 1],
			heading: [path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]],
		})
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
	const { outline, town, roll, radius, form } = plan
	const spare = run.closed
		? SOUTH
		: run.rays[Math.floor(run.rays.length * (0.35 + 0.3 * roll()))]
	const turn = FORM.turnOf(form)
	const sideways =
		turn === null
			? []
			: [0, 1, 2, 3]
					.map(
						(side) => (turn + (side * SITE.rays) / 4 + SITE.rays) % SITE.rays,
					)
					.filter((ray) => run.rays.includes(ray))
	const rays = sideways.length
		? sideways
		: entries.length
			? entries.map(({ ray }) => ray)
			: [spare]
	if (
		turn === null &&
		run.closed &&
		entries.length === 1 &&
		radius > SECOND_GATE_FROM
	)
		rays.push((rays[0] + SITE.rays / 2) % SITE.rays)
	const sides = CIRCUIT.corners({
		outline,
		run: CIRCUIT.unwind({ run, rays }),
		wanted: rays.map((ray) => CIRCUIT.edge({ outline, ray })),
		pins:
			turn === null
				? []
				: CIRCUIT.squareCorners(turn)
						.filter((ray) => run.rays.includes(ray))
						.map((ray) => CIRCUIT.edge({ outline, ray })),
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
		const crowded = [sides[k], sides.at(k - 1)!].some(
			(side) =>
				side.gate && Math.abs(PLANE.heading([side.from, side.to])[0]) < STEEP,
		)
		if (crowded && run.closed) return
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

function embank({ plan, run, entries, toward }: EmbankParams): Crossing | null {
	const bridge = WATERFRONT.build({
		plan,
		run,
		toward: toward ?? entries[0]?.at ?? null,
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
		return null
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
	return bridge
}

/** Corners of an older wall at a share of the way out, or none where a planned town has no room for one. */
function innerCorners({ plan, share }: InnerCornersParams): TownPoint[] {
	const { site, outline, roll, lattice } = plan
	if (lattice) {
		const ring: TownPoint[] = [
			[-1, -1],
			[1, -1],
			[1, 1],
			[-1, 1],
		]
		const corners = ring.flatMap(([a, b], k) => {
			const [nextA, nextB] = ring[(k + 1) % 4]
			return [0, 1, 2].map((third) =>
				lattice.at([
					a + ((nextA - a) * third) / 3,
					b + ((nextB - b) * third) / 3,
				]),
			)
		})
		const roomy = corners.every(
			(point) => CIRCUIT.depth({ outline, point }) > INNER_ROOM,
		)
		return roomy ? corners : []
	}
	const spun = Math.floor(roll() * SITE.rays)
	return Array.from({ length: INNER_SIDES }, (_, k) => {
		const ray =
			(spun + Math.round((SITE.rays * (k + 0.4 * roll())) / INNER_SIDES)) %
			SITE.rays
		return PLANE.between({
			from: site.centre,
			to: CIRCUIT.edge({ outline, ray }),
			share: share * (0.92 + 0.16 * roll()),
		})
	})
}

/** Keeps the wall of an earlier, smaller town around the middle of a large city, with a gate on each street. */
function addInnerWall(plan: Plan): void {
	const { streets, roll } = plan
	const corners = innerCorners({ plan, share: 0.48 + 0.08 * roll() })
	if (!corners.length) return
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
	const { quarters, site, town } = plan
	const edges = quarters.flatMap((outline) =>
		outline.reaches.map((_, ray) => CIRCUIT.edge({ outline, ray })),
	)
	const tops = edges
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
function outliers({ marks, nameplate, ways }: Plan): PlannedClearing[] {
	const { foot, height } = nameplate
	const picked: PlannedClearing[] = [-1, 0, 1].map((side) => ({
		at: [foot[0] + side * NAME_WIDTH * 0.3, foot[1] + height / 2],
		reach: 0.9,
	}))
	for (const { kind, path } of ways)
		if (kind === "aqueduct")
			for (let length = 0; length < PLANE.length(path); length += ARCH_STEP) {
				const [x, y] = PLANE.pointAt({ path, length })
				picked.push({ at: [x, y + 0.3], reach: 0.8 })
			}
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

/** Hands a road that comes over the river to the half of the town on its own bank. */
function handOver({ entry, plan }: HandOverParams): Entry[] {
	const { outline, site } = plan
	const ashore = entry.path.findIndex(
		(point) =>
			site.probe(point) !== null && CIRCUIT.depth({ outline, point }) < 0,
	)
	if (ashore < 0) return []
	const at = entry.path[ashore]
	return [
		{
			...entry,
			at,
			ray: CIRCUIT.rayAt({ outline, point: at }),
			path: entry.path.slice(ashore),
			along: entry.along + entry.out * ashore,
		},
	]
}

/** Gives each half of a twin town the roads that come in on its own side. Those that only cross from one to the other are its bridge. */
function shareOut({ near, far }: ShareOutParams): void {
	const sorted = [
		{ plan: near, other: far },
		{ plan: far, other: near },
	].map(({ plan, other }) => {
		const wet = new Set(
			plan.outline.runs.flatMap((run) => (run.wet ? run.rays : [])),
		)
		const over = plan.entries.filter(({ ray }) => wet.has(ray))
		return {
			kept: plan.entries.filter(({ ray }) => !wet.has(ray)),
			given: over
				.filter(({ path }) =>
					path.every(
						(point) => CIRCUIT.depth({ outline: other.outline, point }) <= 0,
					),
				)
				.flatMap((entry) => handOver({ entry, plan: other })),
		}
	})
	near.entries = [...sorted[0].kept, ...sorted[1].given]
	far.entries = [...sorted[1].kept, ...sorted[0].given]
}

/** Whether the halves of a twin town run into each other, as they would round the end of a bay. */
function overlap({ near, far }: ShareOutParams): boolean {
	return far.outline.reaches.some((_, ray) => {
		const point = CIRCUIT.edge({ outline: far.outline, ray })
		return CIRCUIT.depth({ outline: near.outline, point }) > -HALVES_APART
	})
}

/** Raises the walls and waterfronts of one half of a town, or of a whole one, and returns the bridge to the other half. */
function surround({ plan, toward }: QuarterParams): Crossing | null {
	const { outline, entries: all, radius } = plan
	let bridge: Crossing | null = null
	for (const run of outline.runs) {
		const entries = all.filter(({ ray }) => run.rays.includes(ray))
		if (!run.wet) enclose({ plan, run, entries })
		else if (radius >= QUAY_FROM) {
			const facing =
				toward &&
				!bridge &&
				run.rays.includes(CIRCUIT.rayAt({ outline, point: toward }))
			bridge =
				embank({ plan, run, entries, toward: facing ? toward : null }) ?? bridge
		} else
			for (const entry of entries) join({ plan, entry, at: entry.at, skip: 0 })
	}
	return bridge
}

/** Builds the smaller half of a twin town from the end of the bridge. */
function settleFar({ plan, landing }: LandingParams): void {
	const { outline, entries, town } = plan
	for (const run of outline.runs)
		if (run.wet) WATERFRONT.embank({ plan, run })
		else
			enclose({
				plan,
				run,
				entries: entries.filter(({ ray }) => run.rays.includes(ray)),
			})
	enter({ plan, from: landing })
	if (town.walled)
		plan.marks.push({
			foot: PLANE.step({
				from: landing,
				heading: PLANE.heading([landing, plan.market]),
				length: 0.2,
			}),
			kind: "spire",
			size: 1.2,
			outlying: false,
		})
	BLOCKS.fill({ plan, yards: LANDMARKS.build(plan) })
}

/** Plans a town in one shape, or returns null where its two halves cannot be joined or its hill has no room. */
function draft({ town, ground, roads, form }: DraftParams): Draft | null {
	let salt = 0
	const roll = () =>
		HASH.unit({ seed: town.seed, channel: CHANNEL, salt: salt++ })
	const { pointAt, planeOf } = frameOf(town)
	const probe = (point: TownPoint) => ground.heightAt(pointAt(point))
	const whole = size(town)
	const passing = roads.map(({ points, ...road }) => ({
		...road,
		path: points.map(planeOf),
	}))
	const marks: Plan["marks"] = []
	const shared = {
		form,
		roll,
		marks,
		quarters: [] as Plan["quarters"],
		roads: [] as Plan["roads"],
		roadEnds: [] as Plan["roadEnds"],
		ways: [] as Plan["ways"],
		barriers: [] as Plan["barriers"],
		grounds: [] as Plan["grounds"],
		nameplate: { foot: [0, 0] as const, width: 0, height: 0 },
	}
	const planOn = ({ site, radius }: GroundPlanParams): Plan => {
		const pulls = passing.flatMap(({ path }) =>
			path
				.filter((_, k) => k % 3 === 0)
				.map(
					(point): TownPoint => [
						point[0] - site.centre[0],
						point[1] - site.centre[1],
					],
				)
				.filter((off) => Math.abs(PLANE.spread(off) - radius) < 1.2)
				.map(PLANE.angle),
		)
		const outline = CIRCUIT.trace({
			site,
			radius,
			pulls,
			turn: FORM.turnOf(form),
			roll,
		})
		shared.quarters.push(outline)
		return {
			...shared,
			town,
			site,
			outline,
			radius,
			entries: ENTRIES.find({ outline, roads: passing }),
			streets: [],
			innerWall: [],
			hill: null,
			lattice: null,
			market: site.centre,
		}
	}
	const near = form.kind === "twin" ? whole * FORM.halves.near : whole
	const place = { dry: ground.dry, probe, radius: near }
	const plan = planOn({
		site:
			form.kind === "loop"
				? SITE.look({ ...place, centre: form.centre })
				: SITE.survey(place),
		radius: near,
	})
	let far: Plan | null = null
	if (form.kind === "twin") {
		const radius = whole * FORM.halves.far
		far = planOn({
			site: SITE.look({ dry: false, probe, radius, centre: form.far }),
			radius,
		})
		if (overlap({ near: plan, far })) return null
		far.town = { ...town, isCapital: false, wonder: null }
		shareOut({ near: plan, far })
	}
	if (form.kind === "hill") {
		plan.hill = HILL.raise(plan)
		if (!plan.hill) return null
		plan.market = plan.hill.foot
		plan.barriers.push(...HILL.barriers(plan.hill))
	}
	if (form.kind === "mountain") {
		plan.hill = MOUNTAIN.raise({ plan, lean: form.lean })
		if (!plan.hill) return null
		plan.market = plan.hill.foot
		plan.barriers.push(...HILL.barriers(plan.hill))
	}
	const turn = FORM.turnOf(form)
	if (turn !== null) plan.lattice = LANES.lattice({ plan, turn })
	const bridge = surround({ plan, toward: far && far.site.centre })
	// After the jetties, which make way for the mouths of canals.
	LANES.pave(plan)
	if (form.kind === "canal" && turn === null && !CANALS.ring(plan)) return null
	if (far) {
		if (!bridge) return null
		settleFar({ plan: far, landing: bridge.to })
	}
	if (
		town.walled &&
		town.population >= wallStyle.innerFrom &&
		!plan.hill &&
		// Their canals were the older town's moat.
		form.kind !== "canal"
	)
		addInnerWall(plan)
	HILL.shade(plan)
	addNameplate(plan)
	const yards = LANDMARKS.build(plan)
	CANALS.span(plan)
	BLOCKS.fill({ plan, yards })
	MONUMENTS.build(plan)
	for (const path of plan.roads) BLOCKS.ribbon({ plan, path })
	COUNTRY.settle(plan)
	if (far) COUNTRY.settle({ ...far, nameplate: plan.nameplate })
	return { plan, pointAt, planeOf }
}

/** The flat frame that a town is planned in, as the view shows its ground. */
function frameOf(town: TownSite): Omit<Draft, "plan"> {
	const east = VEC3.unit(VEC3.cross({ a: town.pole, b: town.at }))
	const north = VEC3.cross({ a: town.at, b: east })
	return {
		pointAt: ([across, up]) => {
			const [x, y] = [(across * house) / town.stretch, up * house]
			return VEC3.unit([
				town.at[0] + x * east[0] + y * north[0],
				town.at[1] + x * east[1] + y * north[1],
				town.at[2] + x * east[2] + y * north[2],
			])
		},
		planeOf: (at) => [
			(VEC3.dot({ a: at, b: east }) * town.stretch) / house,
			VEC3.dot({ a: at, b: north }) / house,
		],
	}
}

/** Radius of a town with the strip along its wall, in house widths. */
const size = (town: TownSite): number =>
	houses(town) + (town.walled ? WALL_MARGIN : 0)

/** Lays out one town in the shape that its land or its builders gave it: streets from its gates to a market and church, rows of houses between them, and a wall or a waterfront around. The same town always gets the same plan. */
function layout({ town, ground, roads }: LayoutParams): TownLayout {
	const { pointAt } = frameOf(town)
	const refused = new Set<Form["kind"]>()
	for (;;) {
		const form = FORM.choose({
			town,
			dry: ground.dry,
			probe: (point) => ground.heightAt(pointAt(point)),
			radius: size(town),
			refused,
		})
		const drafted = draft({ town, ground, roads, form })
		if (drafted) return finish({ ...drafted, ground, form: form.kind })
		if (form.kind === "round")
			throw new Error("A round town can always be planned")
		refused.add(form.kind)
	}
}

/** Sets a plan down on the ground. */
function finish({
	plan,
	pointAt,
	planeOf,
	ground,
	form,
}: FinishParams): TownLayout {
	const { site, quarters } = plan
	const probe = (point: TownPoint) => ground.heightAt(pointAt(point))
	const edges = quarters.flatMap((outline) =>
		outline.reaches.map((_, ray) => CIRCUIT.edge({ outline, ray })),
	)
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
		reach:
			house *
			(Math.max(
				...edges.map(([x, y]) =>
					PLANE.spread([x - site.centre[0], y - site.centre[1]]),
				),
			) +
				0.6),
		form,
		names: [
			plan.nameplate.foot,
			[
				plan.nameplate.foot[0],
				Math.min(...edges.map(([, up]) => up)) - NAME_HEIGHT - 0.3,
			] as const,
		].map((foot) => ({
			shift: [foot[0] * house, foot[1] * house],
			spots: [-0.5, 0, 0.5].map(
				(side) =>
					spot([foot[0] + side * NAME_WIDTH, foot[1] + NAME_HEIGHT / 2]).at,
			),
		})),
		covers: ({ at, margin }) =>
			quarters.some(
				(outline) => CIRCUIT.depth({ outline, point: planeOf(at) }) > -margin,
			),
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
