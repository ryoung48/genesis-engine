import { MONUMENTS } from "@/ui/genesis/renderer/settlement-sprawl/layout/monuments"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import { SITE } from "@/ui/genesis/renderer/settlement-sprawl/layout/site"
import type {
	Bank,
	BankParams,
	Berth,
	Crossing,
	CrossingParams,
	FrontParams,
	MooringParams,
	WaterfrontParams,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/waterfront/types"

const TURN = (2 * Math.PI) / SITE.rays
/** Water wider than this, in house widths, has jetties in place of a bridge. */
const WIDEST_BRIDGE = 3.2
/** Room along the quay for each jetty. */
const JETTY_ROOM = 2.1
const MOST_JETTIES = 6
/** Length of quay from which a harbour has a breakwater. */
const MOLE_FROM = 6.5
const BOAT_ROOM = 0.95
/** How far jetties keep from a wonder in the water. */
const WONDER_ROOM = 1.5

function bankOf({ plan, run }: FrontParams): Bank {
	const { centre, shore } = plan.site
	const { reaches } = plan.outline
	const path = run.rays.map((ray) =>
		PLANE.step({
			from: centre,
			heading: PLANE.ray(ray * TURN),
			length: Math.min(shore[ray] - 0.06, reaches[ray] + 0.4),
		}),
	)
	const out = path.map((_, k): TownPoint => {
		const [x, y] = PLANE.heading([
			path[Math.max(0, k - 2)],
			path[Math.min(path.length - 1, k + 2)],
		])
		return [y, -x]
	})
	return { path, out }
}

/** The shortest way over narrow water, near where the road across comes in and away from the ends of the quay. */
function crossing({ plan, bank, toward }: CrossingParams): Crossing | null {
	const { probe } = plan.site
	let best: Crossing | null = null
	let least = Number.POSITIVE_INFINITY
	const margin = Math.ceil(bank.path.length * 0.15)
	for (let k = margin; k < bank.path.length - margin; k++) {
		const heading = bank.out[k]
		let wet = false
		for (let length = 0.3; length <= WIDEST_BRIDGE; length += 0.15) {
			const far = PLANE.step({ from: bank.path[k], heading, length })
			if (probe(far) === null) {
				wet = true
				continue
			}
			if (!wet) continue
			const landing = PLANE.step({ from: far, heading, length: 0.6 })
			const aside = PLANE.length([bank.path[k], toward])
			if (length + aside < least && probe(landing) !== null) {
				least = length + aside
				best = {
					from: PLANE.step({ from: bank.path[k], heading, length: -0.12 }),
					to: PLANE.step({ from: far, heading, length: 0.18 }),
				}
			}
			break
		}
	}
	return best
}

function moor({ plan, kind, foot, size }: MooringParams): void {
	const [x, y] = foot
	const afloat = ([0, 0.6] as const).every(
		(rise) => plan.site.probe([x, y + rise]) === null,
	)
	const clear =
		plan.ways.every(
			({ kind, path }) =>
				kind === "street" ||
				PLANE.distance({ point: [x, y + 0.2], path }) > 0.42,
		) &&
		plan.marks.every(
			({ foot: other, size: room }) =>
				PLANE.length([foot, other]) > Math.max(BOAT_ROOM, 0.5 * room + 0.7),
		)
	if (afloat && clear) plan.marks.push({ foot, kind, size, outlying: false })
}

function jetties({ plan, bank }: BankParams): void {
	const { roll, site } = plan
	const afloat = (point: TownPoint) => site.probe(point) === null
	const berths: Berth[] = []
	const total = PLANE.length(bank.path)
	const wanted = Math.min(MOST_JETTIES, Math.floor(total / JETTY_ROOM))
	for (let jetty = 0; jetty < wanted; jetty++) {
		const share = (jetty + 0.5 + 0.3 * (roll() - 0.5)) / wanted
		const k = Math.round(share * (bank.path.length - 1))
		const [from, heading] = [bank.path[k], bank.out[k]]
		const length = 1 + 0.7 * roll()
		const end = PLANE.step({ from, heading, length })
		if (!afloat(end) || !afloat(PLANE.step({ from, heading, length: 0.5 })))
			continue
		if (
			plan.marks.some(
				({ foot, kind }) =>
					kind === plan.town.wonder &&
					PLANE.distance({ point: foot, path: [from, end] }) < WONDER_ROOM,
			)
		)
			continue
		const moles = plan.ways.filter(({ kind }) => kind === "mole")
		if (
			moles.some(
				({ path }) =>
					Math.min(
						PLANE.distance({ point: end, path }),
						PLANE.distance({ point: from, path }),
					) < 1,
			)
		)
			continue
		plan.ways.push({ kind: "pier", path: [from, end], outlying: false })
		if (roll() < 0.75)
			berths.push({ end, heading, side: roll() < 0.5 ? 1 : -1 })
	}
	// Boats come last, so that they keep off every jetty.
	for (const { end, heading, side } of berths)
		moor({
			plan,
			kind: "skiff",
			foot: [
				end[0] + heading[0] * 0.15 - heading[1] * 0.6 * side,
				end[1] + heading[1] * 0.15 + heading[0] * 0.6 * side - 0.2,
			],
			size: 0.75 + 0.25 * roll(),
		})
	for (let boat = 0; boat < wanted / 2; boat++) {
		const k = Math.floor(roll() * bank.path.length)
		const foot = PLANE.step({
			from: bank.path[k],
			heading: bank.out[k],
			length: 2.6 + 1.6 * roll(),
		})
		moor({ plan, kind: "ship", foot, size: 1.05 + 0.25 * roll() })
	}
}

/** A curved breakwater with a light at its end. */
function mole({ plan, bank }: BankParams): void {
	const total = PLANE.length(bank.path)
	if (total < MOLE_FROM) return
	const first = plan.roll() < 0.5
	const k = first ? 1 : bank.path.length - 2
	const out = bank.out[k]
	const [x, y] = PLANE.heading(bank.path)
	const turn = first ? 1 : -1
	const length = Math.min(3, total * 0.3)
	const from = bank.path[k]
	const elbow = PLANE.step({ from, heading: out, length: 1.9 })
	const end: TownPoint = [
		elbow[0] + turn * x * length + out[0] * 0.5,
		elbow[1] + turn * y * length + out[1] * 0.5,
	]
	const path = [
		from,
		...[0.25, 0.5, 0.75, 1].map((share) =>
			PLANE.between({
				from: PLANE.between({ from, to: elbow, share }),
				to: PLANE.between({ from: elbow, to: end, share }),
				share,
			}),
		),
	]
	if (path.slice(1).some((point) => plan.site.probe(point) !== null)) return
	plan.ways.push({ kind: "mole", path, outlying: false })
	const { wonder } = plan.town
	const onMole =
		wonder && MONUMENTS.onMoles.has(wonder) && !MONUMENTS.isBuilt(plan)
	plan.marks.push({
		foot: end,
		kind: onMole ? wonder : "lighthouse",
		size: onMole ? MONUMENTS.afloat : 1.15,
		outlying: false,
	})
}

function embank(params: FrontParams): Bank {
	const bank = bankOf(params)
	params.plan.ways.push({
		kind: "quay",
		path: bank.path.filter((_, k) => k % 2 === 0 || k === bank.path.length - 1),
		outlying: false,
	})
	return bank
}

/** Builds the side of a town that faces water. Returns the bridge, if a road comes in over water narrow enough for one. */
function build({ plan, run, toward }: WaterfrontParams): Crossing | null {
	const bank = embank({ plan, run })
	const over = toward && crossing({ plan, bank, toward })
	if (over) {
		plan.ways.push({
			kind: "bridge",
			path: [over.from, over.to],
			outlying: false,
		})
		return over
	}
	mole({ plan, bank })
	MONUMENTS.launch(plan)
	jetties({ plan, bank })
	return null
}

export const WATERFRONT = {
	build,
	embank,
	widestBridge: WIDEST_BRIDGE,
}
