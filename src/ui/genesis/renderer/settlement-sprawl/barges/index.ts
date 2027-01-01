import { HASH } from "@/model/shared/random/hash"
import { uiParchment } from "@/ui/components/tokens"
import type {
	Barge,
	BargeReachParams,
	FitParams,
	FloatParams,
} from "@/ui/genesis/renderer/settlement-sprawl/barges/types"
import { SPRAWL_LAYOUT } from "@/ui/genesis/renderer/settlement-sprawl/layout"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"

const { house, barges: style } = uiParchment.sprawl
const CHANNEL = 47
/** Places that must all be water, in lengths of the barge from the middle of its keel. */
const HULL: readonly TownPoint[] = [-0.52, -0.26, 0, 0.26, 0.52].flatMap(
	(across): TownPoint[] => [
		[across, -0.04],
		[across, 0.24],
	],
)
const MIDSHIPS = 0.1
/** Clear ground around a barge, against its length. */
const ROOM = 0.75

/** How far from the heart of a city its barge sails, in radians, or null for a smaller town. */
function reach({ town, layout }: BargeReachParams): number | null {
	return town.population >= uiParchment.settlement.cityFrom
		? layout.reach + style.reach * house
		: null
}

/** A barge of one size on a stretch of river, if the water there holds all of its hull. */
function fit({
	town,
	stretch,
	size,
	ground,
	coast,
	clear,
}: FitParams): Barge | null {
	const { pointAt, planeOf } = SPRAWL_LAYOUT.frameOf({
		...town,
		at: stretch.from,
	})
	const at = pointAt([0, -MIDSHIPS * size])
	const elevation = coast.heightAt(at)
	if (elevation === null) return null
	const afloat = HULL.every(([across, up]) => {
		const spot = pointAt([across * size, (up - MIDSHIPS) * size])
		return ground.heightAt(spot) === null && coast.heightAt(spot) !== null
	})
	if (!afloat || !clear({ at, room: ROOM * size * house })) return null
	return {
		at,
		elevation,
		kind: "barge",
		size,
		outlying: true,
		heading: planeOf(stretch.to)[0] < 0 ? -1 : 1,
	}
}

/** Sets one barge on the widest water near a city, the same one each time, or none where it has no room. */
function float({ streams, others, ...params }: FloatParams): Barge | null {
	const { seed } = params.town
	const open = streams
		.filter(
			({ half, from }) =>
				half > style.narrowest * house &&
				others.every(
					({ at }) =>
						Math.hypot(at[0] - from[0], at[1] - from[1], at[2] - from[2]) >
						style.apart * house,
				),
		)
		.map((stretch, salt) => ({
			stretch,
			turn: HASH.unit({ seed, channel: CHANNEL, salt }),
		}))
		.sort((a, b) => a.turn - b.turn)
	for (const size of style.sizes)
		for (const { stretch } of open) {
			const barge = fit({ ...params, stretch, size })
			if (barge) return barge
		}
	return null
}

export const SPRAWL_BARGES = { reach, float }
