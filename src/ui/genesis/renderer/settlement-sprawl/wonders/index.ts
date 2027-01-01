import { HASH } from "@/model/shared/random/hash"
import { FAMOUS } from "@/ui/genesis/renderer/settlement-sprawl/famous"
import type { FamousPlace } from "@/ui/genesis/renderer/settlement-sprawl/famous/types"
import type { WonderKind } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type {
	WonderRule,
	WondersParams,
	WonderTown,
} from "@/ui/genesis/renderer/settlement-sprawl/wonders/types"

const CHANNEL = 13
/** Fewest people who could keep up a wonder. */
const LEAST = 12_000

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
		styles: new Set(["tibetan", "pagoda", "japanese", "indic", "stilted"]),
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
const EARTH: readonly FamousPlace<WonderKind>[] = [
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
	if (earth) return FAMOUS.find({ towns, places: EARTH })
	const given = new Map<number, WonderKind>()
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
