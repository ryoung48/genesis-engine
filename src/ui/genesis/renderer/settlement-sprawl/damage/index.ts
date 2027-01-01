import type { WarDamage } from "@/model/history/record/war-damage/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { HASH } from "@/model/shared/random/hash"
import { uiParchment } from "@/ui/components/tokens"
import type {
	BetweenParams,
	Breached,
	BreachParams,
	Wreckage,
	WreckParams,
} from "@/ui/genesis/renderer/settlement-sprawl/damage/types"
import type {
	House,
	HouseKind,
	Spot,
	Way,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

const style = uiParchment.sprawl
const SEED = 61
/** Share of the buildings wrecked, inside the town and out in its fields, by harm. */
const SHARE = {
	1: { town: 0.04, outskirts: 0.55 },
	2: { town: 0.3, outskirts: 0.7 },
	3: { town: 0.65, outskirts: 0.85 },
} as const
/** How much of the wreckage is still there once rebuilding is under way. */
const LEFT = 0.4
/** Places where the wall is brought down, by harm. */
const BREACHES = { 1: 0, 2: 2, 3: 5 } as const
/** Length of wall that comes down at a breach, and of each ragged end beside it, in house widths. */
const GAP = 1.8
const STUB = 0.7
/** Room between heaps of fallen stone along a breach, in house widths. */
const HEAP = 0.6
const TOWERS: ReadonlySet<HouseKind> = new Set(["turret", "spire"])
/** Smoke columns over one place, by harm. */
const PLUMES = { 1: 2, 2: 4, 3: 7 } as const

const HOUSES: readonly HouseKind[] = ["hollow", "sagged", "hollow", "rubble"]
const GREAT: ReadonlySet<HouseKind> = new Set([
	"church",
	"cathedral",
	"greatTemple",
	"abbey",
	"keep",
	"market",
])
/** What becomes of things other than houses. */
const BECOMES: Partial<Record<HouseKind, HouseKind>> = {
	field: "fallow",
	orchard: "snag",
	windmill: "hollow",
	watermill: "hollow",
	stall: "rubble",
	wares: "rubble",
	belfry: "chimney",
}
const BURNABLE: ReadonlySet<HouseKind> = new Set([
	"gable",
	"gableLeft",
	"long",
	"tall",
	"terrace",
	...GREAT,
	...(Object.keys(BECOMES) as HouseKind[]),
])

function ruinOf({ kind, roll }: { kind: HouseKind; roll: number }): HouseKind {
	if (GREAT.has(kind)) return "shell"
	return BECOMES[kind] ?? HOUSES[Math.floor(roll * HOUSES.length)]
}

function apart(from: Vec3, to: Vec3): number {
	return Math.hypot(from[0] - to[0], from[1] - to[1], from[2] - to[2])
}

function between({ from, to, share }: BetweenParams): Spot {
	const mix = (a: number, b: number) => a + (b - a) * share
	return {
		at: [
			mix(from.at[0], to.at[0]),
			mix(from.at[1], to.at[1]),
			mix(from.at[2], to.at[2]),
		],
		elevation: mix(from.elevation, to.elevation),
	}
}

/** Brings down some lengths of a wall, leaving ragged ends and heaps of stone. */
function breach({ ways, count, roll }: BreachParams): Breached {
	const isWall = ({ kind }: Way) => kind === "wall" || kind === "farWall"
	const lengths = ways.map((way) =>
		isWall(way) ? apart(way.from.at, way.to.at) / style.house : 0,
	)
	const whole = lengths.reduce((sum, length) => sum + length, 0)
	const breaches = Math.min(Math.ceil(count), Math.floor(whole / (2 * GAP)))
	// One to each equal part of the wall, so that they do not run together.
	const centres = Array.from(
		{ length: breaches },
		(_, k) => ((k + 0.2 + 0.6 * roll(k)) * whole) / breaches,
	)
	const result: Breached = { ways: [], rubble: [], holes: [] }
	let along = 0
	ways.forEach((way, k) => {
		const length = lengths[k]
		if (length === 0) {
			result.ways.push(way)
			return
		}
		const start = along
		along += length
		const depth = (at: number) =>
			Math.min(...centres.map((centre) => Math.abs(at - centre)))
		const edges = centres.flatMap((centre) =>
			[-GAP / 2 - STUB, -GAP / 2, GAP / 2, GAP / 2 + STUB].map(
				(offset) => centre + offset,
			),
		)
		const cuts = [
			start,
			...edges
				.filter((edge) => edge > start && edge < along)
				.sort((a, b) => a - b),
			along,
		]
		const spot = (at: number) =>
			between({ from: way.from, to: way.to, share: (at - start) / length })
		for (let i = 1; i < cuts.length; i++) {
			const [from, to] = [cuts[i - 1], cuts[i]]
			const middle = depth((from + to) / 2)
			const piece = { ...way, from: spot(from), to: spot(to) }
			if (middle > GAP / 2 + STUB) result.ways.push(piece)
			else if (middle > GAP / 2)
				result.ways.push({ ...piece, kind: "slightedWall" })
		}
		for (const centre of centres)
			for (let at = centre - GAP / 2; at <= centre + GAP / 2; at += HEAP) {
				if (at < start || at >= along) continue
				result.rubble.push({
					...spot(at),
					kind: "rubble",
					size: 0.7 + 0.5 * roll(Math.round(at * 10)),
					outlying: way.outlying,
				})
				result.holes.push(spot(at).at)
			}
	})
	return result
}

/** The same buildings of a place burn each time, and rebuilding restores some of them. */
function wreck({ damage, houses, ways, seed }: WreckParams): Wreckage {
	const roll = (channel: number, salt: number) =>
		HASH.unit({ seed: SEED + seed, channel, salt })
	const burning = damage.stage === "burning"
	const burnt: House[] = []
	const standing = houses.map((house, k) => {
		if (!BURNABLE.has(house.kind)) return house
		const share = SHARE[damage.harm][house.outlying ? "outskirts" : "town"]
		const luck = roll(1, k)
		if (luck >= share) return house
		if (!burning && luck >= LEFT * share)
			return roll(3, k) < 0.12 ? { ...house, kind: "scaffold" as const } : house
		const ruin = {
			...house,
			kind: ruinOf({ kind: house.kind, roll: roll(2, k) }),
		}
		burnt.push(ruin)
		return ruin
	})

	const ramparts = breach({
		ways,
		count: BREACHES[damage.harm] * (burning ? 1 : LEFT),
		roll: (salt) => roll(4, salt),
	})
	// Towers that stood where the wall came down fall with it.
	const upright = standing.map((house) =>
		TOWERS.has(house.kind) &&
		ramparts.holes.some(
			(hole) => apart(hole, house.at) < 0.5 * GAP * style.house,
		)
			? { ...house, kind: "rubble" as const }
			: house,
	)

	// Spread over the whole of what burnt, rather than in the order it was built.
	const smoke = burning
		? burnt
				.map((house, k) => ({ house, luck: roll(5, k) }))
				.filter(({ house }) => house.kind !== "fallow" && house.kind !== "snag")
				.sort((a, b) => a.luck - b.luck)
				.slice(0, PLUMES[damage.harm])
				.map(({ house }) => house)
		: []
	return {
		houses: [
			...upright,
			...ramparts.rubble,
			...smoke.map((house, k) => ({
				...house,
				kind: "plume" as const,
				size: 1.6 + 0.9 * roll(6, k),
			})),
		],
		ways: ramparts.ways,
	}
}

/** Tells one state of damage from another. */
const keyOf = (damage: WarDamage | undefined): string =>
	damage ? `${damage.harm}${damage.stage}` : ""

export const SPRAWL_DAMAGE = { wreck, keyOf }
