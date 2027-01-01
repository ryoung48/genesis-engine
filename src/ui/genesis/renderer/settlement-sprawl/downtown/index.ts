import { uiParchment } from "@/ui/components/tokens"
import type { RaiseParams } from "@/ui/genesis/renderer/settlement-sprawl/downtown/types"
import type {
	DowntownKind,
	House,
	HouseKind,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

/** One skyscraper for each step of the square root of this many people. */
const PEOPLE_PER_TOWER = 25_000
const MOST_TOWERS = 40
/** House widths between one skyscraper and the next. */
const SPACING = 1.3
/** Sizes of the tower at the very middle and of those at the edge of the cluster. */
const TALLEST = 2.2
const SHORTEST = 1.4
/** Ordinary buildings, which may be pulled down for a tower. */
const CLEARED: ReadonlySet<HouseKind> = new Set([
	"gable",
	"gableLeft",
	"long",
	"tall",
	"terrace",
])
const SHAPES: readonly DowntownKind[] = ["setback", "slanted", "needle"]

const apart = (from: House["at"], to: House["at"]): number =>
	Math.hypot(from[0] - to[0], from[1] - to[1], from[2] - to[2])

/** Puts skyscrapers in place of the houses nearest the middle of a city, more for a larger one. */
function raise({ houses, heart, population }: RaiseParams): House[] {
	const wanted = Math.min(
		MOST_TOWERS,
		Math.floor(Math.sqrt(population / PEOPLE_PER_TOWER)),
	)
	const gap = SPACING * uiParchment.sprawl.house
	const chosen: House[] = []
	const nearest = houses
		.filter(({ kind, outlying }) => !outlying && CLEARED.has(kind))
		.sort((a, b) => apart(a.at, heart.at) - apart(b.at, heart.at))
	for (const house of nearest) {
		if (chosen.length >= wanted) break
		if (chosen.every((other) => apart(other.at, house.at) >= gap))
			chosen.push(house)
	}
	const towers = new Map(
		chosen.map((house, k) => [
			house,
			{
				...house,
				kind: SHAPES[k % SHAPES.length],
				size: TALLEST - ((TALLEST - SHORTEST) * k) / chosen.length,
			},
		]),
	)
	return houses.map((house) => towers.get(house) ?? house)
}

export const SPRAWL_DOWNTOWN = { raise }
