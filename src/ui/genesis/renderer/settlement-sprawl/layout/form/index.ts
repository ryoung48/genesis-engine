import { HASH } from "@/model/shared/random/hash"
import type {
	Form,
	FormParams,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/form/types"
import { PLANE } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import { SITE } from "@/ui/genesis/renderer/settlement-sprawl/layout/site"
import { WATERFRONT } from "@/ui/genesis/renderer/settlement-sprawl/layout/waterfront"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const CHANNEL = 12
/** Radii from which towns take each shape, in house widths. */
const SHAPED_FROM = 2.6
const TWIN_FROM = 3
const HILL_FROM = 2.9
/** Share of the towns that could be cut in two by their river, and of those on rough ground, that are. */
const TWINS = 0.6
const HILLS = 0.7
/** Radius of each half of a twin town, against that of a whole one. */
const HALVES = { near: 0.82, far: 0.64 }
/** Share of the land around that a river must cut off, and the room it must leave. */
const LOOP_WET = 0.62
const LOOP_ROOM = 0.62
const LOOP_LOOKS = 24
const LOOP_REACH = 1.25
const LOOP_MOVES = [0, 0.35, 0.7]
/** Difference in height across a town's ground that makes it rough, on the map's own scale. */
const ROUGH = 0.11
/** Chance that a town of each style was laid out to a plan. */
const PLANNED: Record<SettlementStyle, number> = {
	pagoda: 0.85,
	japanese: 0.65,
	pyramid: 0.6,
	andean: 0.5,
	mediterranean: 0.45,
	indic: 0.4,
	yurt: 0.3,
	pueblo: 0.3,
	mudbrick: 0.3,
	stilted: 0.25,
	domed: 0.15,
	gabled: 0.15,
	onion: 0.1,
	towerhouse: 0.1,
	tibetan: 0,
	thatched: 0,
	lodge: 0,
	norse: 0,
	polynesian: 0,
	rockcut: 0,
	arctic: 0,
}

/** The place near the town that water closes in the most while leaving room to build. */
function loopOf({ probe, radius }: FormParams): TownPoint | null {
	const farthest = LOOP_REACH * radius
	let best: TownPoint | null = null
	let most = LOOP_WET
	for (const move of LOOP_MOVES)
		for (let way = 0; way < (move ? 8 : 1); way++) {
			const heading = PLANE.ray((way * Math.PI) / 4)
			const at = (share: number) =>
				PLANE.step({
					from: [0, 0],
					heading,
					length: share * move * radius,
				})
			if ([0.25, 0.5, 0.75, 1].some((share) => probe(at(share)) === null))
				continue
			const from = at(1)
			const shores = Array.from({ length: LOOP_LOOKS }, (_, k) =>
				SITE.shore({
					probe,
					from,
					heading: PLANE.ray((2 * Math.PI * k) / LOOP_LOOKS),
					farthest,
					pace: 0.4,
				}),
			)
			const wet = shores.filter((shore) => shore < farthest).length
			const room = shores.reduce((sum, shore) => sum + Math.min(shore, radius))
			// An island has no neck to wall off.
			if (
				wet === LOOP_LOOKS ||
				wet / LOOP_LOOKS <= most ||
				room / LOOP_LOOKS / radius < LOOP_ROOM
			)
				continue
			most = wet / LOOP_LOOKS
			best = from
		}
	return best
}

/** The middle of the far half of a town, over water narrow enough to bridge. */
function farBankOf({ probe, radius }: FormParams): TownPoint | null {
	const half = HALVES.far * radius
	let best: TownPoint | null = null
	let least = Number.POSITIVE_INFINITY
	for (let look = 0; look < LOOP_LOOKS; look++) {
		const heading = PLANE.ray((2 * Math.PI * look) / LOOP_LOOKS)
		const at = (length: number) => PLANE.step({ from: [0, 0], heading, length })
		const farthest = 0.9 * radius
		const shore = SITE.shore({
			probe,
			from: [0, 0],
			heading,
			farthest,
			pace: 0.3,
		})
		if (shore >= farthest) continue
		let width = 0.15
		while (width < WATERFRONT.widestBridge && probe(at(shore + width)) === null)
			width += 0.15
		if (width >= WATERFRONT.widestBridge) continue
		const middle = at(shore + width + 0.75 * half)
		const room = [0, 1, 2, 3, 4, 5, 6, 7].every(
			(way) =>
				probe(
					PLANE.step({
						from: middle,
						heading: PLANE.ray((way * Math.PI) / 4),
						length: 0.6 * half,
					}),
				) !== null,
		)
		if (!room || shore + width >= least) continue
		least = shore + width
		best = middle
	}
	return best
}

function isRough({ probe, radius }: FormParams): boolean {
	const heights = [0.5, 1, 2].flatMap((share) =>
		Array.from({ length: 12 }, (_, way) =>
			probe(
				PLANE.step({
					from: [0, 0],
					heading: PLANE.ray((way * Math.PI) / 6),
					length: share * radius,
				}),
			),
		).filter((height) => height !== null),
	)
	return Math.max(...heights) - Math.min(...heights) > ROUGH
}

/** Picks the shape of a town: what its land calls for first, and then what its builders favour. */
function choose(params: FormParams): Form {
	const { town, dry, radius } = params
	const chance = (salt: number) =>
		HASH.unit({ seed: town.seed, channel: CHANNEL, salt })
	if (radius < SHAPED_FROM) return { kind: "round" }
	if (!dry) {
		const centre = loopOf(params)
		if (centre) return { kind: "loop", centre }
		const far =
			radius > TWIN_FROM && chance(0) < TWINS ? farBankOf(params) : null
		if (far) return { kind: "twin", far }
	}
	if (chance(1) < PLANNED[town.style])
		return { kind: "grid", turn: Math.round(4 * (chance(2) - 0.5)) }
	if (radius > HILL_FROM && chance(3) < HILLS && isRough(params))
		return { kind: "hill" }
	return { kind: "round" }
}

export const FORM = { choose, halves: HALVES }
