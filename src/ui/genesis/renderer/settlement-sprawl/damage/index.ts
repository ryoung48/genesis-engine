import type { WarDamage } from "@/model/history/record/war-damage/types"
import { HASH } from "@/model/shared/random/hash"
import type {
	Wreckage,
	WreckParams,
} from "@/ui/genesis/renderer/settlement-sprawl/damage/types"
import type {
	House,
	HouseKind,
	Way,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

const SEED = 61
/** Share of the buildings wrecked, inside the town and out in its fields, by harm. */
const SHARE = {
	1: { town: 0.04, outskirts: 0.55 },
	2: { town: 0.3, outskirts: 0.7 },
	3: { town: 0.65, outskirts: 0.85 },
} as const
/** How much of the wreckage is still there once rebuilding is under way. */
const LEFT = 0.4
/** Share of the stretches of wall that are broken down, by harm. */
const BREACHED = { 1: 0, 2: 0.12, 3: 0.3 } as const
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

	const fallen: House[] = []
	const kept: Way[] = []
	const ramparts = ways.flatMap((way, k) =>
		way.kind === "wall" || way.kind === "farWall" ? [k] : [],
	)
	// A fixed share falls, so that no sacked town keeps its whole ring.
	const breached = new Set(
		[...ramparts]
			.sort((a, b) => roll(4, a) - roll(4, b))
			.slice(
				0,
				Math.ceil(
					ramparts.length * BREACHED[damage.harm] * (burning ? 1 : LEFT),
				),
			),
	)
	ways.forEach((way, k) => {
		if (!breached.has(k)) kept.push(way)
		else
			fallen.push({
				...way.from,
				kind: "rubble",
				size: 1.1,
				outlying: way.outlying,
			})
	})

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
			...standing,
			...fallen,
			...smoke.map((house, k) => ({
				...house,
				kind: "plume" as const,
				size: 1.6 + 0.9 * roll(6, k),
			})),
		],
		ways: kept,
	}
}

/** Tells one state of damage from another. */
const keyOf = (damage: WarDamage | undefined): string =>
	damage ? `${damage.harm}${damage.stage}` : ""

export const SPRAWL_DAMAGE = { wreck, keyOf }
