import { VEC3 } from "@/model/shared/math/vec3"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { HASH } from "@/model/shared/random/hash"
import { uiParchment } from "@/ui/components/tokens"
import type {
	BuildWorksParams,
	WorkState,
	Works,
} from "@/ui/genesis/renderer/great-walls/works/types"
import type {
	HouseKind,
	Spot,
	WayKind,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

const { house } = uiParchment.sprawl
const CHANNEL = 41
const SECTION = 14
const SHARE = { fallen: 0.2, rising: 0.16 }
const PIECE = 1.1
const TOWERS = { every: 6, tall: 4, size: 2.2, gate: 2.8 }
const RUIN = { gap: 0.18, spill: 0.1 }
const SCAFFOLDS = 4
const FINEST = { scaffolds: 4, yards: 2 }

const sumOf = ([[ax, ay, az], [bx, by, bz]]: readonly [Vec3, Vec3]): Vec3 => [
	ax + bx,
	ay + by,
	az + bz,
]

function statesOf({ wall }: Pick<BuildWorksParams, "wall">): WorkState[] {
	const count = Math.max(1, Math.ceil(wall.points.length / SECTION))
	const roll = (section: number) =>
		HASH.unit({ seed: wall.seed, channel: CHANNEL, salt: section })
	const states = Array.from({ length: count }, (_, section): WorkState => {
		const luck = roll(section)
		if (luck < SHARE.fallen) return "fallen"
		return luck < SHARE.fallen + SHARE.rising ? "rising" : "sound"
	})
	if (count < 4) return states
	if (!states.includes("fallen")) states[Math.floor(count / 4)] = "fallen"
	if (!states.includes("rising")) states[Math.floor((3 * count) / 4)] = "rising"
	return states
}

function build({
	wall,
	scale,
	style,
	era,
	survey,
	towns,
	place,
}: BuildWorksParams): Works {
	const { points, seed } = wall
	const states = statesOf({ wall })
	const stateAt = (i: number) =>
		states[Math.min(states.length - 1, Math.floor(i / SECTION))]
	const stride = Math.max(1, Math.round(PIECE * scale))
	const works: Works = { houses: [], ways: [], footings: [] }
	const middle = points[points.length >> 1]
	const ends = [points[0], points[points.length - 1]]
	const { heightAt } = survey({
		at: middle,
		reach:
			Math.max(
				...ends.map((end) =>
					Math.hypot(
						end[0] - middle[0],
						end[1] - middle[1],
						end[2] - middle[2],
					),
				),
			) +
			10 * house,
	})
	const spotAt = (at: Vec3): Spot | null => {
		const elevation = heightAt(at)
		const built = towns.some(
			(town) =>
				Math.hypot(town.at[0] - at[0], town.at[1] - at[1], town.at[2] - at[2]) <
				town.reach,
		)
		return elevation === null || built ? null : { at, elevation }
	}
	const stand = ({
		spot,
		kind,
		size,
	}: {
		spot: Spot
		kind: HouseKind
		size: number
	}) =>
		works.houses.push({
			...spot,
			kind,
			size,
			outlying: false,
			position: place(spot),
			style,
			era,
		})

	const lay = ({ kind, from, to }: { kind: WayKind; from: Spot; to: Spot }) => {
		works.footings.push(to)
		works.ways.push({
			kind,
			from: place(from),
			to: place(to),
			outlying: false,
			start: 0,
			craft: "usual",
		})
	}
	const stops: number[] = []
	for (let i = 0; i < points.length - 1; i += stride) stops.push(i)
	stops.push(points.length - 1)
	const spots = stops.map((i) => spotAt(points[i]))
	for (let k = 1; k < stops.length; k++) {
		const [from, to] = [spots[k - 1], spots[k]]
		if (!from || !to) continue
		const state = stateAt(stops[k - 1])
		if (state !== "fallen") {
			lay({ kind: state === "sound" ? "greatWall" : "risingWall", from, to })
			continue
		}
		// A ruin stands at uneven heights, with its stones spilled in the breaches.
		const half = spotAt(VEC3.unit(sumOf([from.at, to.at])))
		if (!half) continue
		for (const [part, [start, end]] of [
			[from, half],
			[half, to],
		].entries()) {
			const luck = HASH.unit({
				seed,
				channel: CHANNEL + 1,
				salt: 2 * stops[k - 1] + part,
			})
			if (luck < RUIN.gap) {
				if (luck < RUIN.spill) stand({ spot: start, kind: "rubble", size: 1.3 })
			} else lay({ kind: "brokenWall", from: start, to: end })
		}
	}

	const every = Math.max(1, Math.round(TOWERS.every * scale))
	let tower = 0
	for (let i = 0; i < points.length; i += every, tower++) {
		const spot = spotAt(points[i])
		if (!spot) continue
		const state = stateAt(i)
		if (state === "fallen") stand({ spot, kind: "rubble", size: TOWERS.size })
		else if (state === "rising") continue
		else if (tower % TOWERS.tall === 0)
			stand({ spot, kind: "spire", size: TOWERS.gate })
		else stand({ spot, kind: "turret", size: TOWERS.size })
	}

	const between = Math.max(1, Math.round(SCAFFOLDS * scale))
	for (let i = between >> 1; i < points.length; i += between) {
		if (scale > FINEST.scaffolds || stateAt(i) !== "rising") continue
		const spot = spotAt(points[i])
		if (spot) stand({ spot, kind: "scaffold", size: TOWERS.size })
	}

	// A crane and cut stone wait behind each section that is going up again.
	states.forEach((state, section) => {
		if (scale > FINEST.yards || state !== "rising") return
		const from = section * SECTION
		for (const [kind, share] of [
			["crane", 0.3],
			["blocks", 0.7],
		] as const) {
			const i = Math.min(points.length - 2, from + Math.round(share * SECTION))
			const [at, next] = [points[i], points[i + 1]]
			const aside = VEC3.unit(
				VEC3.cross({
					a: at,
					b: [next[0] - at[0], next[1] - at[1], next[2] - at[2]],
				}),
			)
			const off = 1.8 * house * scale
			const spot = spotAt(
				VEC3.unit([
					at[0] - off * aside[0],
					at[1] - off * aside[1],
					at[2] - off * aside[2],
				]),
			)
			if (spot) stand({ spot, kind, size: 2.6 })
		}
	})
	return works
}

export const GREAT_WALL_WORKS = { build }
