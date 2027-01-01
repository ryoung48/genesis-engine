import { VEC3 } from "@/model/shared/math/vec3"
import { HASH } from "@/model/shared/random/hash"
import { FAMOUS } from "@/ui/genesis/renderer/settlement-sprawl/famous"
import type { FamousPlace } from "@/ui/genesis/renderer/settlement-sprawl/famous/types"
import type { WonderKind } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type {
	ShuffleParams,
	WonderRule,
	WondersParams,
	WonderTown,
} from "@/ui/genesis/renderer/settlement-sprawl/wonders/types"

const CHANNEL = 13
/** Fewest people who could keep up a wonder. */
const LEAST = 12_000
/** A world holds only this many of all the kinds there are, so that no two worlds have the same ones. */
const MOST = 8
/** Wonders stand at least this far apart, in radians. */
const APART = 0.1
const KIND_CHANNEL = 14
const OWN_CHANNEL = 15

/** What Earth has too. */
const FAMILIAR: readonly WonderRule[] = [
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
		kind: "seaGate",
		styles: new Set(["japanese", "pagoda", "stilted"]),
		ground: "harbour",
	},
	{
		kind: "giantHeads",
		styles: new Set(["polynesian", "andean", "stilted"]),
		ground: "any",
	},
	{
		kind: "greatPyramid",
		styles: new Set(["mudbrick", "domed", "andean"]),
		ground: "dry",
	},
	{
		kind: "sphinx",
		styles: new Set(["mudbrick", "domed", "towerhouse"]),
		ground: "dry",
	},
	{
		kind: "sunPyramid",
		styles: new Set(["pyramid", "andean", "pueblo", "lodge"]),
		ground: "dry",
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
		kind: "horseman",
		styles: new Set(["yurt", "onion", "tibetan"]),
		ground: "any",
	},
	{
		kind: "gardens",
		styles: new Set(["mudbrick", "domed", "indic", "towerhouse", "andean"]),
		ground: "any",
	},
	{
		kind: "spiralMinaret",
		styles: new Set(["domed", "mudbrick", "towerhouse"]),
		ground: "any",
	},
	{ kind: "columnTemple", styles: new Set(["mediterranean"]), ground: "any" },
	{
		kind: "greatDome",
		styles: new Set(["mediterranean", "onion", "domed"]),
		ground: "any",
	},
	{
		kind: "giantStatue",
		styles: new Set(["tibetan", "pagoda", "japanese", "indic", "stilted"]),
		ground: "any",
	},
	{
		kind: "templeMountain",
		styles: new Set(["stilted", "indic", "pyramid"]),
		ground: "any",
	},
	{
		kind: "greatStupa",
		styles: new Set(["stilted", "indic", "tibetan"]),
		ground: "any",
	},
	{ kind: "marbleTomb", styles: new Set(["indic", "domed"]), ground: "any" },
	{
		kind: "greatPagoda",
		styles: new Set(["pagoda", "japanese"]),
		ground: "any",
	},
	{
		kind: "leaningTower",
		styles: new Set(["mediterranean", "gabled"]),
		ground: "any",
	},
	{ kind: "greatTower", styles: new Set(["gabled"]), ground: "any" },
	{ kind: "manyDomes", styles: new Set(["onion"]), ground: "any" },
	{
		kind: "staveChurch",
		styles: new Set(["norse", "thatched"]),
		ground: "any",
	},
]

/** What only worlds other than Earth have. */
const INVENTED: readonly WonderRule[] = [
	{
		kind: "worldTree",
		styles: new Set([
			"lodge",
			"thatched",
			"norse",
			"polynesian",
			"stilted",
			"gabled",
			"onion",
		]),
		ground: "any",
	},
	{
		kind: "giantBones",
		styles: new Set([
			"yurt",
			"arctic",
			"norse",
			"towerhouse",
			"pueblo",
			"mudbrick",
			"andean",
		]),
		ground: "any",
	},
	{
		kind: "stoneHand",
		styles: new Set([
			"andean",
			"pyramid",
			"pueblo",
			"domed",
			"mediterranean",
			"tibetan",
		]),
		ground: "any",
	},
	{
		kind: "buriedGiant",
		styles: new Set([
			"mudbrick",
			"mediterranean",
			"gabled",
			"indic",
			"pyramid",
			"yurt",
		]),
		ground: "any",
	},
	{
		kind: "crystalSpires",
		styles: new Set([
			"arctic",
			"tibetan",
			"lodge",
			"japanese",
			"onion",
			"pueblo",
			"andean",
		]),
		ground: "any",
	},
	{
		kind: "armillary",
		styles: new Set(["domed", "pagoda", "gabled", "mediterranean", "indic"]),
		ground: "any",
	},
	{
		kind: "greatBell",
		styles: new Set([
			"japanese",
			"pagoda",
			"onion",
			"tibetan",
			"stilted",
			"norse",
		]),
		ground: "any",
	},
	{
		kind: "eternalFlame",
		styles: new Set([
			"towerhouse",
			"domed",
			"mudbrick",
			"indic",
			"mediterranean",
			"yurt",
		]),
		ground: "any",
	},
	{
		kind: "shellPalace",
		styles: new Set(["polynesian", "stilted", "mediterranean", "thatched"]),
		ground: "any",
	},
	{
		kind: "skyBridge",
		styles: new Set(["gabled", "towerhouse", "onion", "mudbrick", "pagoda"]),
		ground: "any",
	},
	{
		kind: "seaSerpent",
		styles: new Set([
			"norse",
			"polynesian",
			"gabled",
			"thatched",
			"arctic",
			"pagoda",
			"stilted",
		]),
		ground: "harbour",
	},
	{
		kind: "greatSundial",
		styles: new Set([
			"pyramid",
			"andean",
			"domed",
			"indic",
			"pueblo",
			"pagoda",
		]),
		ground: "any",
	},
	{
		kind: "turtleTemple",
		styles: new Set([
			"pagoda",
			"japanese",
			"stilted",
			"indic",
			"polynesian",
			"lodge",
		]),
		ground: "any",
	},
	{
		kind: "giantSword",
		styles: new Set([
			"gabled",
			"norse",
			"onion",
			"yurt",
			"thatched",
			"japanese",
		]),
		ground: "any",
	},
	{
		kind: "skyStair",
		styles: new Set([
			"andean",
			"pyramid",
			"mudbrick",
			"tibetan",
			"pueblo",
			"towerhouse",
		]),
		ground: "any",
	},
	{
		kind: "greatMask",
		styles: new Set([
			"pyramid",
			"thatched",
			"stilted",
			"indic",
			"polynesian",
			"mudbrick",
		]),
		ground: "any",
	},
	{
		kind: "stoneRing",
		styles: new Set([
			"arctic",
			"yurt",
			"pueblo",
			"towerhouse",
			"domed",
			"norse",
			"andean",
		]),
		ground: "any",
	},
	{
		kind: "greatHourglass",
		styles: new Set([
			"domed",
			"mudbrick",
			"towerhouse",
			"mediterranean",
			"gabled",
		]),
		ground: "any",
	},
	{
		kind: "dragonPillar",
		styles: new Set([
			"pagoda",
			"gabled",
			"onion",
			"norse",
			"tibetan",
			"japanese",
		]),
		ground: "any",
	},
	{
		kind: "giantMushrooms",
		styles: new Set([
			"lodge",
			"onion",
			"thatched",
			"norse",
			"gabled",
			"stilted",
		]),
		ground: "any",
	},
	{
		kind: "hillArk",
		styles: new Set([
			"norse",
			"gabled",
			"mudbrick",
			"polynesian",
			"domed",
			"arctic",
		]),
		ground: "any",
	},
	{
		kind: "windHarp",
		styles: new Set([
			"tibetan",
			"yurt",
			"andean",
			"arctic",
			"mediterranean",
			"lodge",
		]),
		ground: "any",
	},
	{
		kind: "lotusPalace",
		styles: new Set(["indic", "stilted", "pagoda", "domed", "japanese"]),
		ground: "harbour",
	},
	{
		kind: "krakenArms",
		styles: new Set([
			"mediterranean",
			"norse",
			"polynesian",
			"onion",
			"arctic",
			"gabled",
			"mudbrick",
		]),
		ground: "harbour",
	},
]

/** Where Earth has or had them, among its cities: the sphinx is the one of Tanis, the tomb that of Humayun in Delhi, the horseman the one that Leonardo planned for Milan and the stave church that of Fantoft. */
const EARTH: readonly FamousPlace<WonderKind>[] = [
	{ kind: "greatPyramid", lonDeg: 31.13, latDeg: 29.98 },
	{ kind: "greatLight", lonDeg: 29.89, latDeg: 31.21 },
	{ kind: "colossus", lonDeg: 28.23, latDeg: 36.45 },
	{ kind: "gardens", lonDeg: 44.42, latDeg: 32.54 },
	{ kind: "giantStatue", lonDeg: 135.84, latDeg: 34.69 },
	{ kind: "stoneCircle", lonDeg: -1.79, latDeg: 51.07 },
	{ kind: "greatTower", lonDeg: 7.75, latDeg: 48.58 },
	{ kind: "sphinx", lonDeg: 31.88, latDeg: 30.98 },
	{ kind: "sunPyramid", lonDeg: -88.57, latDeg: 20.68 },
	{ kind: "columnTemple", lonDeg: 23.73, latDeg: 37.97 },
	{ kind: "templeMountain", lonDeg: 103.87, latDeg: 13.41 },
	{ kind: "greatStupa", lonDeg: 96.15, latDeg: 16.8 },
	{ kind: "marbleTomb", lonDeg: 77.25, latDeg: 28.59 },
	{ kind: "greatPagoda", lonDeg: 118.78, latDeg: 32.01 },
	{ kind: "seaGate", lonDeg: 132.32, latDeg: 34.3 },
	{ kind: "spiralMinaret", lonDeg: 43.88, latDeg: 34.21 },
	{ kind: "horseman", lonDeg: 9.19, latDeg: 45.46 },
	{ kind: "leaningTower", lonDeg: 10.4, latDeg: 43.72 },
	{ kind: "greatDome", lonDeg: 28.98, latDeg: 41.01 },
	{ kind: "manyDomes", lonDeg: 37.62, latDeg: 55.75 },
	{ kind: "staveChurch", lonDeg: 5.33, latDeg: 60.34 },
]

/** Draws lots that large towns are likely to win and that seldom change hands as towns grow. */
const lot = ({ id, population }: WonderTown): number =>
	Math.log(HASH.unit({ seed: id, channel: CHANNEL, salt: 0 }) || 1e-9) /
	population

const shuffled = ({ rules, seed, channel }: ShuffleParams): WonderRule[] =>
	rules
		.map((rule, salt) => ({
			rule,
			turn: HASH.unit({ seed, channel, salt }),
		}))
		.sort((a, b) => a.turn - b.turn)
		.map(({ rule }) => rule)

/** The kinds of wonder in the order in which a world builds them: one of its own, then one like Earth's, and so on. */
function inTurn(seed: number): WonderRule[] {
	const invented = shuffled({ rules: INVENTED, seed, channel: OWN_CHANNEL })
	const familiar = shuffled({ rules: FAMILIAR, seed, channel: KIND_CHANNEL })
	const turns = Math.max(invented.length, familiar.length)
	return Array.from({ length: turns }, (_, turn) => [
		...invented.slice(turn, turn + 1),
		...familiar.slice(turn, turn + 1),
	]).flat()
}

/** Gives a few towns of the world one wonder each, by town id. */
function assign({
	towns,
	earth,
	seed,
	wet,
	crowded,
}: WondersParams): ReadonlyMap<number, WonderKind> {
	if (earth) return FAMOUS.find({ towns, places: EARTH })
	const given = new Map<WonderTown, WonderKind>()
	const hopefuls = towns
		.filter(({ population }) => population >= LEAST)
		.sort((a, b) => lot(b) - lot(a))
	for (const { kind, styles, ground } of inTurn(seed)) {
		if (given.size === MOST) break
		const winner = hopefuls.find(
			(town) =>
				styles.has(town.style) &&
				[...given.keys()].every(
					({ at }) => VEC3.dot({ a: at, b: town.at }) < Math.cos(APART),
				) &&
				(ground === "any" || wet(town) === (ground === "harbour")) &&
				!crowded(town),
		)
		if (winner) given.set(winner, kind)
	}
	return new Map([...given].map(([{ id }, kind]) => [id, kind]))
}

export const WONDERS = { assign }
