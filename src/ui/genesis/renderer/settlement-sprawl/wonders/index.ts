import { VEC3 } from "@/model/shared/math/vec3"
import { HASH } from "@/model/shared/random/hash"
import { lonLatToUnitXyz } from "@/ui/genesis/renderer/settlement-overlay"
import type { WonderKind } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type {
	WonderPlace,
	WonderRule,
	WondersParams,
	WonderTown,
} from "@/ui/genesis/renderer/settlement-sprawl/wonders/types"

const CHANNEL = 13
/** Fewest people who could keep up a wonder. */
const LEAST = 12_000
/** Earth's own are left out only where hardly anyone lives. */
const LEAST_ON_EARTH = 1000
/** The largest town this close to a place on Earth, in radians, has what stands there. */
const NEAR = 0.015

const RULES: readonly WonderRule[] = [
	{
		kind: "greatLight",
		styles: new Set(["mediterranean", "domed", "indic", "gabled", "mudbrick"]),
		ground: "harbour",
	},
	{
		kind: "colossus",
		styles: new Set(["mediterranean", "domed", "mudbrick", "polynesian"]),
		ground: "harbour",
	},
	{
		kind: "greatPyramid",
		styles: new Set(["mudbrick", "domed", "pyramid", "andean"]),
		ground: "dry",
	},
	{
		kind: "gardens",
		styles: new Set(["mudbrick", "domed", "indic", "towerhouse", "andean"]),
		ground: "any",
	},
	{
		kind: "giantStatue",
		styles: new Set([
			"tibetan",
			"pagoda",
			"japanese",
			"indic",
			"stilted",
			"rockcut",
		]),
		ground: "any",
	},
	{
		kind: "stoneCircle",
		styles: new Set([
			"yurt",
			"norse",
			"thatched",
			"lodge",
			"polynesian",
			"pueblo",
			"arctic",
		]),
		ground: "dry",
	},
	{
		kind: "greatTower",
		styles: new Set(["gabled", "onion"]),
		ground: "any",
	},
]

/** Where Earth has or had them. */
const EARTH: readonly WonderPlace[] = [
	{ kind: "greatPyramid", lonDeg: 31.13, latDeg: 29.98 },
	{ kind: "greatLight", lonDeg: 29.89, latDeg: 31.21 },
	{ kind: "colossus", lonDeg: 28.23, latDeg: 36.45 },
	{ kind: "gardens", lonDeg: 44.42, latDeg: 32.54 },
	{ kind: "giantStatue", lonDeg: 135.84, latDeg: 34.69 },
	{ kind: "stoneCircle", lonDeg: -1.83, latDeg: 51.18 },
	{ kind: "greatTower", lonDeg: 7.75, latDeg: 48.58 },
]

/** Draws lots that large towns are likely to win and that seldom change hands as towns grow. */
const lot = ({ id, population }: WonderTown): number =>
	Math.log(HASH.unit({ seed: id, channel: CHANNEL, salt: 0 }) || 1e-9) /
	population

/** Gives a few towns of the world one wonder each, by town id. */
function assign({
	towns,
	earth,
	wet,
}: WondersParams): ReadonlyMap<number, WonderKind> {
	const given = new Map<number, WonderKind>()
	if (earth) {
		for (const place of EARTH) {
			const spot = lonLatToUnitXyz(place.lonDeg, place.latDeg)
			const away = ({ at }: WonderTown) =>
				Math.acos(VEC3.dot({ a: at, b: spot }))
			const home = towns
				.filter(
					(town) =>
						town.population >= LEAST_ON_EARTH &&
						!given.has(town.id) &&
						away(town) < NEAR,
				)
				.sort((a, b) => b.population - a.population)[0]
			if (home) given.set(home.id, place.kind)
		}
		return given
	}
	const hopefuls = towns
		.filter(({ population }) => population >= LEAST)
		.sort((a, b) => lot(b) - lot(a))
	for (const { kind, styles, ground } of RULES) {
		const winner = hopefuls.find(
			(town) =>
				!given.has(town.id) &&
				styles.has(town.style) &&
				(ground === "any" || wet(town) === (ground === "harbour")),
		)
		if (winner) given.set(winner.id, kind)
	}
	return given
}

export const WONDERS = { assign }
