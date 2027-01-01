import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { HASH } from "@/model/shared/random/hash"
import { uiParchment } from "@/ui/components/tokens"
import { BLOCKS } from "@/ui/genesis/renderer/settlement-sprawl/layout/blocks"
import type { Yard } from "@/ui/genesis/renderer/settlement-sprawl/layout/blocks/types"
import { CIRCUIT } from "@/ui/genesis/renderer/settlement-sprawl/layout/circuit"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import { SITE } from "@/ui/genesis/renderer/settlement-sprawl/layout/site"
import type {
	ApproachParams,
	LayoutParams,
	Plan,
	PopulationParams,
	Spot,
	TownLayout,
	WalledParams,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import { WATERFRONT } from "@/ui/genesis/renderer/settlement-sprawl/layout/waterfront"
import type { FrontParams } from "@/ui/genesis/renderer/settlement-sprawl/layout/waterfront/types"

const { house } = uiParchment.sprawl
const wallStyle = uiParchment.walls
const FEWEST = 6
const MOST = 300
const CHANNEL = 11
/** A wall stands this far outside the plain edge of its town, in house widths. */
const WALL_MARGIN = 0.9
/** How far anything drawn for a town reaches from its marker, against its radius and beyond that. */
const FARTHEST = { times: 2.7, plus: 6.5 }
/** Towns with less radius than this, in house widths, have no quay or bridge. */
const QUAY_FROM = 2.4
const OUTLIER_SPACING = 0.9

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

function addRoad({ plan, from, heading }: ApproachParams): void {
	const { roll, site } = plan
	const bow = 0.3 * (roll() - 0.5)
	const long = PLANE.bend({
		from,
		to: PLANE.step({ from, heading, length: 2.6 + plan.radius * 0.6 }),
		bow,
	})
	const wet = long.findIndex((point) => site.probe(point) === null)
	const path = wet < 0 ? long : long.slice(0, Math.max(0, wet - 1))
	if (path.length < 2) return
	plan.roads.push(path)
	plan.ways.push({ kind: "road", path, outlying: false })
}

function addStreet({ plan, from, heading }: ApproachParams): void {
	const path = PLANE.bend({
		from,
		to: [from[0] + heading[0], from[1] + heading[1]],
		bow: 0.3 * (plan.roll() - 0.5),
	})
	plan.streets.push(path)
	plan.ways.push({ kind: "street", path, outlying: false })
}

/** Opens a way into the town at a place on its edge: a street in to the market, and a road out. */
function enter({ plan, from, heading }: ApproachParams): void {
	const [x, y] = plan.site.centre
	addStreet({ plan, from, heading: [x - from[0], y - from[1]] })
	addRoad({ plan, from, heading })
}

/** Raises the land side of a town, or only leaves openings in it where the town has no wall. */
function enclose({ plan, run }: FrontParams): void {
	const { outline, town, site, roll } = plan
	const corners = CIRCUIT.corners({ outline, run, roll })
	const gates = CIRCUIT.gates({
		corners,
		closed: run.closed,
		radius: plan.radius,
	})
	for (let side = 1; side < corners.length; side++) {
		const [from, to] = [corners[side - 1], corners[side]]
		const [x, y] = PLANE.heading([from, to])
		const middle = PLANE.between({ from, to, share: 0.5 })
		const gate = gates.includes(side - 1)
		if (town.walled)
			plan.ways.push({
				kind: x > 0 ? "wall" : "farWall",
				path: [from, to],
				outlying: false,
			})
		if (!gate) continue
		if (town.walled)
			plan.marks.push({
				foot: middle,
				kind: Math.abs(x) > 0.5 ? "gate" : "spire",
				size: 1.25,
				outlying: false,
			})
		const off = PLANE.heading([site.centre, middle])
		enter({
			plan,
			from: middle,
			heading: PLANE.heading([
				[0, 0],
				[off[0] + y, off[1] - x],
			]),
		})
	}
	if (!town.walled) return
	corners.forEach((foot, k) => {
		if (run.closed && k === corners.length - 1) return
		// The towers where a wall meets the water stand taller than the rest.
		const atWater = !run.closed && (k === 0 || k === corners.length - 1)
		plan.marks.push({
			foot,
			kind: atWater ? "spire" : "turret",
			size: atWater ? 1.3 : 1,
			outlying: false,
		})
	})
}

function embank({ plan, run }: FrontParams): void {
	const bridge = WATERFRONT.build({ plan, run })
	if (!bridge) {
		const from = CIRCUIT.edge({
			outline: plan.outline,
			ray: run.rays[run.rays.length >> 1],
		})
		const [x, y] = plan.site.centre
		addStreet({ plan, from, heading: [x - from[0], y - from[1]] })
		return
	}
	const { from, to } = bridge
	const [x, y] = plan.site.centre
	addStreet({ plan, from, heading: [x - from[0], y - from[1]] })
	addRoad({ plan, from: to, heading: PLANE.heading([from, to]) })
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

/** Puts up the large buildings, and returns the ground to keep clear around them and the market. */
function landmarks(plan: Plan): Yard[] {
	const { site, town, radius, roll } = plan
	const [x, y] = site.centre
	const room = Math.min(1.25, 0.45 + radius * 0.16)
	const yards: Yard[] = [{ centre: [x, y], across: room, up: room * 0.72 }]
	// On the north side of the market, or whichever side is not too near the edge.
	const church = [0.42, -0.9]
		.flatMap((up) =>
			[-0.1, 1.1, -1.3].map(
				(across): TownPoint => [x + room * across, y + room * up],
			),
		)
		.reduce((best, foot) => {
			const room = ([across, up]: TownPoint) =>
				Math.min(
					1,
					CIRCUIT.depth({ outline: plan.outline, point: [across, up + 0.7] }),
				)
			return room(foot) > room(best) ? foot : best
		})
	plan.marks.push({
		foot: church,
		kind: "church",
		size: Math.min(1.5, 1.05 + radius * 0.06),
		outlying: false,
	})
	yards.push({ centre: [church[0], church[1] + 0.35], across: 0.95, up: 0.7 })
	if (!town.isCapital) return yards
	// The castle stands at the edge of the town, on whichever side its streets leave most room.
	let best: TownPoint = [x, y]
	let most = -1
	for (let way = 0; way < 12; way++) {
		const ray = Math.round(((way + roll()) * SITE.rays) / 12) % SITE.rays
		const edge = CIRCUIT.edge({ outline: plan.outline, ray })
		const length = PLANE.length([site.centre, edge])
		const point = PLANE.between({
			from: site.centre,
			to: edge,
			share: Math.max(0.35, 1 - 1.5 / length),
		})
		const space = Math.min(
			...plan.streets.map((path) => PLANE.distance({ point, path })),
			PLANE.length([site.centre, point]) * 0.7,
		)
		if (space <= most) continue
		most = space
		best = point
	}
	plan.marks.push({
		foot: [best[0], best[1] - 0.4],
		kind: "keep",
		size: 1.6,
		outlying: false,
	})
	yards.push({ centre: best, across: 1.25, up: 0.85 })
	return yards
}

/** Picks out enough of the houses beyond the town for circles around them to take in the rest. */
function outliers(plan: Plan): TownPoint[] {
	const picked: TownPoint[] = []
	for (const { foot, outlying } of plan.marks)
		if (
			outlying &&
			picked.every((other) => PLANE.length([other, foot]) > OUTLIER_SPACING)
		)
			picked.push(foot)
	return picked
}

/** Lays out one town the way old towns grew: streets from its gates to a market and church, rows of houses between them, and a wall or a waterfront around. The same town always gets the same plan. */
function layout({ town, ground }: LayoutParams): TownLayout {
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
	const outline = CIRCUIT.trace({ site, radius: size, roll })
	const plan: Plan = {
		town,
		site,
		outline,
		roll,
		radius: size,
		streets: [],
		roads: [],
		marks: [],
		ways: [],
	}
	for (const run of outline.runs) {
		if (!run.wet) enclose({ plan, run })
		else if (size >= QUAY_FROM) embank({ plan, run })
	}
	BLOCKS.fill({ plan, yards: landmarks(plan) })
	for (const path of plan.roads) BLOCKS.ribbon({ plan, path })
	BLOCKS.farms(plan)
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
		rise:
			house *
			(Math.max(
				...outline.reaches.map((_, ray) => CIRCUIT.edge({ outline, ray })[1]),
			) +
				0.5),
		outliers: outliers(plan).map(spot),
	}
}

export const SPRAWL_LAYOUT = { radius, farthest, isWalled, layout }
