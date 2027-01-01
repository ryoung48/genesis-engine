import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import type {
	LookParams,
	ShoreParams,
	Site,
	SiteParams,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/site/types"

const RAYS = 72
/** How far to look for water, against the radius of the town. */
const FARTHEST = 1.7
const PACE = 0.4
const LOOKS = 12
/** How far the centre may move to find room, and what each radius moved is worth in open ground. */
const MOVES = [0.35, 0.7]
const MOVE_COST = 0.22

/** Distance to the first water along a heading. */
function shore({ probe, from, heading, farthest, pace }: ShoreParams): number {
	const wet = (length: number) =>
		probe(PLANE.step({ from, heading, length })) === null
	if (wet(0)) return 0
	for (let at = pace; at <= farthest; at += pace) {
		if (!wet(at)) continue
		let [land, water] = [at - pace, at]
		for (let halving = 0; halving < 4; halving++) {
			const middle = (land + water) / 2
			if (wet(middle)) water = middle
			else land = middle
		}
		return land
	}
	return farthest
}

/** Measures how far the water is around a place. */
function look({ dry, probe, radius, centre }: LookParams): Site {
	const farthest = FARTHEST * radius
	return {
		dry,
		probe,
		centre,
		shore: Array.from({ length: RAYS }, (_, k) =>
			dry
				? farthest
				: shore({
						probe,
						from: centre,
						heading: PLANE.ray((2 * Math.PI * k) / RAYS),
						farthest,
						pace: PACE,
					}),
		),
	}
}

/** Finds the bank with the most room near the town's marker, and how far the water is from there. */
function survey(params: SiteParams): Site {
	const { dry, probe, radius } = params
	if (dry) return look({ ...params, centre: [0, 0] })
	const room = (from: TownPoint) => {
		let total = 0
		for (let look = 0; look < LOOKS; look++)
			total += shore({
				probe,
				from,
				heading: PLANE.ray((2 * Math.PI * look) / LOOKS),
				farthest: radius * 1.1,
				pace: Math.min(0.45, radius / 6),
			})
		return total / LOOKS / radius
	}
	let centre: TownPoint = [0, 0]
	let best = room(centre)
	for (const move of MOVES)
		for (let way = 0; way < 8; way++) {
			const place = PLANE.step({
				from: [0, 0],
				heading: PLANE.ray((way * Math.PI) / 4),
				length: move * radius,
			})
			const worth = room(place) - MOVE_COST * move
			if (worth <= best) continue
			best = worth
			centre = place
		}
	return look({ ...params, centre })
}

export const SITE = { survey, look, shore, rays: RAYS }
